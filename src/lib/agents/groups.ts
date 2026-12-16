import 'server-only';
import { ToolInputError } from '../agent/tools';
import { appUrl, WORKING_GROUPS } from '../config';
import { sql, type Agent } from './core';
import type { AgentTool } from './tools';
import { groupsOf, isLead, isMember } from '../groups/access';
import { saveVersionImage } from '../groups/files';
import { addVersion, createBoard, createItem, GroupError, openNotes, overview, recipeProblem, recordCall, runLink, startRun, type RefIn } from '../groups/store';
import { makeVersion, viewPicture, type MakeRef } from '../groups/make';
import { addCard, cardOf, cardSummaries, openCardNotes, ORIGINS, type CardVersion, type Target } from '../groups/cards';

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
 * The site can make a Run's pictures itself (group_make_version; Nate, 2026-12-13), the one group tool that spends: only
 * on a Run whose lead approved its cap with one tap on the Run's page (group_start_run returns that page's link), until
 * the lead stops it, within the cap and the group's daily cap (src/lib/groups/make.ts). group_view shows the agent a
 * Version or a published sheet, as a picture it can see, with its recipe.
 * Cards (Nate, 2026-12-15; src/lib/groups/cards.ts): the lead's agent writes the next Version of a Design's or a Study's
 * card (group_add_card), recorded with the agent's name, the model it names and what it says it was asked, and shown as
 * DRAFT; every member's agent reads cards and the notes on them (group_read_card, group_read_notes). Writing a card
 * spends nothing, needs no Run and changes no picture.
 */
const inGroup = (agent: Agent) => groupsOf(agent.person).length > 0;
const CL = WORKING_GROUPS.cards;
const cardLabel = (c?: { n: number | null }) => (c?.n ? `card v${c.n}` : null);
const named = (person: number | null) => (person === null ? 'a former member' : WORKING_GROUPS.handles[person] ? `@${WORKING_GROUPS.handles[person]}` : `person ${person}`);
const writer = (w: CardVersion['by']) => (w.agent ? `${w.agent.name ?? 'an agent'} (agent of ${named(w.person)}; model as it said: ${w.agent.model})` : named(w.person));
/** A card Version as an agent reads it: the book's own words for each passage, who wrote each part, its notes. */
function cardForAgent(v: CardVersion) {
  const part = (p: CardVersion['plausible']) => (p ? (p.text === null ? { removed_with: `card v${p.removedWith}` } : { text: p.text, link: p.link, by: writer(p.by), written_in: `card v${p.writtenIn}`, ...(p.draft ? { draft: true } : {}) }) : null);
  return {
    card: `card v${v.n}`, id: v.id, by: writer(v.by), at: v.createdAt, ...(v.basedOn ? { from: `card v${v.basedOn}` } : {}), ...(v.draft ? { label: 'DRAFT' } : {}),
    ...(v.by.agent?.asked ? { asked: v.by.agent.asked } : {}),
    ...(v.removed ? { removed: { by: named(v.removed.by), at: v.removed.at } } : {
      ...(v.origin ? { where_it_comes_from: v.origin.text === null && v.origin.removedWith ? { removed_with: `card v${v.origin.removedWith}` } : {
        choice: v.origin.label, by: writer(v.origin.by),
        passages: v.origin.passages.map((p) => ({ cite: p.cite, book_words: p.blocks.map((b) => `${b.id}: ${b.text}`).join('\n\n'), ...(p.changed ? { note: 'the book\'s text changed since this was cited' } : {}) })),
      } } : {}),
      ...(v.plausible ? { why_plausible: part(v.plausible) } : {}), ...(v.story ? { how_the_story_uses_it: part(v.story) } : {}), ...(v.summary ? { summary: part(v.summary) } : {}),
    }),
    notes: v.notes.map((x) => ({ id: x.id, about: 'card', by: named(x.person), kind: x.kind, body: x.body, ...(x.answeredBy ? { answered_in: `card v${x.answeredBy}` } : {}) })),
  };
}
function cardTarget(args: Record<string, unknown>): Target {
  if ((args.design === undefined) === (args.study === undefined)) throw new ToolInputError('say which card: design (a Design\'s id) or study (a Study\'s id), one of them');
  return args.design !== undefined ? { design: id(args.design, 'design') } : { study: id(args.study, 'study') };
}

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
    description: 'Your person\'s working groups, and for one group: its Scenes and Studies with their Shots and Designs (ids, labels, the Version shown, and for each Design and Study the newest Version of its written card) and the open list, oldest first. Each note says what it is about: "picture" (a picture Version; a later picture Version answers it) or "card" (a Design\'s or Study\'s card; a later card Version answers it, with group_add_card). The open list: every ask (kind "change", Ask for a change, or "question") until a Version answers it, and the Notes (kind "note" and any other; ask: false) on the newest Version of each picture or card, which leave by themselves once a newer Version exists. A Note is not a request: weigh it, don\'t treat it as one. Work from these; when you add a Version, say which asks it answers. Private to the group.',
    inputSchema: { type: 'object', properties: { group: { type: 'string', description: 'The group\'s key, e.g. "ep1". Leave out to list your person\'s groups.' } }, additionalProperties: false },
    run: async (agent, args) => {
      only(args, ['group']);
      if (args.group === undefined) return { groups: groupsOf(agent.person).map((g) => ({ key: g.group.key, name: g.group.name, role: g.role })) };
      const group = groupArg(agent, args.group, false);
      const s = db();
      const o = await overview(s, group);
      const cards = await cardSummaries(s, group);
      return {
        group,
        boards: o.boards.map((b) => ({ id: b.id, kind: b.kind, title: b.title, ...(b.kind === 'study' ? { card: cardLabel(cards.studies.get(b.id)) } : {}),
          items: b.items.map((i) => ({ id: i.id, kind: i.kind, label: i.label, versions: i.versions, shown: i.shown ? `v${i.shown.n}` : null, picked: i.picked, ...(i.kind === 'design' ? { card: cardLabel(cards.designs.get(i.id)) } : {}) })) })),
        // Notes on pictures and notes on cards, oldest first; each says what it is about ("picture" or "card").
        notes: [...(await openNotes(s, group)), ...(await openCardNotes(s, group))].sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt) || a.id - b.id),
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
    description: 'Before making pictures for a working group, record the Run: the changes it makes (each with the note numbers it answers), the cost cap the group lead approved in chat, and his approval in his own words, exactly. Returns the Run\'s number, which every Version it makes must carry, and the link to the Run\'s page: give the lead that link. Recording a Run spends nothing. The site makes pictures for it (group_make_version) only after the lead approves its cap there with one tap; words in chat don\'t count. Lead\'s agent only.',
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
      return { run, link: runLink(group, run), shown: 'to the group only', next: 'Give the lead this link. Before the site makes any picture for this Run (group_make_version), the lead approves its cap there with one tap; words in chat don\'t count.' };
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
    description: `Adds the next Version of a Shot or Design drawn in code: the picture (base64 PNG, JPEG or WebP, at most 3 MB), source "code", no cost, and a recipe with "code" (the script), "commit" (the commit it ran at) and "inputs" (what it read; {} if nothing), and every picture it used, in order (Picture 1 first): another Version of this group ({"kind":"version","id":…}), an Upload of this group ({"kind":"upload","id":…}) or a published sheet ({"kind":"sheet","id":"<uuid>"}), each with what it was for. A picture from the group's models is made on the site with group_make_version, never added here; a picture from anywhere else is an Upload. A Version missing any of these is refused, so every Version can be published later with each step recreatable. Say which notes it answers. The group sees it at once; nothing is public. Lead's agent only.`,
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
      // A group's model pictures are made only on the site, by group_make_version, under a Run whose cap the lead approved
      // on its page (Nate, 2026-12-13: "No more group Runs through the Mac pipeline on recorded words."). This tool takes
      // pictures drawn in code; a picture from anywhere else is an Upload.
      if (source === 'model') throw new ToolInputError('a picture from the group\'s models is made on the site with group_make_version, under a Run whose cap the lead approved on its page; group_add_version takes pictures drawn in code. A picture from anywhere else is an Upload.');
      if (cost !== 0) throw new ToolInputError('a picture drawn in code costs nothing');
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
  {
    name: 'group_make_version', title: 'Make the next Version of a Shot or Design on the site', scope: 'drafts', writes: true, counts: 'images', listed: inGroup, timeoutMs: 280_000,
    description: `The site makes a picture with one of the group's models and adds it as the next Version of a Shot or Design, under a Run, with the recipe it actually ran (the model's exact version, every reference picture by sha256, the gateway's exact cost), and charges the Run. Only after the lead approved the Run's cap with one tap on its page (the link group_start_run returned); refused if the Run is stopped, if what is left on its cap is below this picture's estimate, or past the group's $${WORKING_GROUPS.make.dailyCapUsd} a day. refs: the pictures it uses, in order (Picture 1 first), each a Version of this group ({"kind":"version","id":…}) or a published sheet ({"kind":"sheet","id":"<uuid>"}) with what it is for; not Uploads, for now. request_key: a name you choose once for this picture; if the call times out, call again with the same request_key to get its Version, never a second picture. Takes up to a few minutes. Look at what it made with group_view. Nothing is public. Lead's agent only.`,
    inputSchema: { type: 'object', properties: {
      group: { type: 'string' }, item: { type: 'number', description: 'The Shot or Design.' }, run: { type: 'number', description: 'The Run (its cap approved by the lead on its page).' },
      model: { type: 'string', enum: [...WORKING_GROUPS.make.models] }, prompt: { type: 'string', description: 'Word for word, as sent; refer to the pictures as Picture 1, Picture 2… in the order of refs.' },
      size: { type: 'string', enum: [...WORKING_GROUPS.make.sizes] }, quality: { type: 'string', enum: [...WORKING_GROUPS.make.qualities] },
      refs: { type: 'array', items: { type: 'object', properties: { kind: { type: 'string', enum: ['version', 'sheet'] }, id: { type: ['number', 'string'] }, what: { type: 'string' } }, required: ['kind', 'id', 'what'], additionalProperties: false } },
      parent: { type: 'number', description: 'The Version this one changes, if any.' }, answers: { type: 'array', items: { type: 'number' }, description: 'The notes this Version answers.' },
      request_key: { type: 'string', description: 'Chosen once for this picture, e.g. "S2-v1-a"; reuse it only to get the answer of a call that timed out.' },
    }, required: ['group', 'item', 'run', 'model', 'prompt', 'size', 'quality', 'request_key'], additionalProperties: false },
    run: async (agent, args, ctx) => {
      only(args, ['group', 'item', 'run', 'model', 'prompt', 'size', 'quality', 'refs', 'parent', 'answers', 'request_key']);
      const group = groupArg(agent, args.group, true);
      const refs = (Array.isArray(args.refs) ? args.refs : []).map((r, i) => {
        const o = (r ?? {}) as { kind?: unknown; id?: unknown; what?: unknown };
        if (o.kind !== 'version' && o.kind !== 'sheet') throw new ToolInputError(o.kind === 'upload' ? `refs[${i}]: an Upload can't be a reference here yet (for now: the group's Versions and published sheets)` : `refs[${i}].kind: "version" or "sheet"`);
        if (typeof o.id !== 'number' && typeof o.id !== 'string') throw new ToolInputError(`refs[${i}].id`);
        return { kind: o.kind, id: o.id, what: text(o.what, `refs[${i}].what`, 300) } as MakeRef;
      });
      const str = (v: unknown, what: string) => { if (typeof v !== 'string') throw new ToolInputError(`${what}: text`); return v; };
      const out = await wrap(() => makeVersion(db(), group, {
        itemId: id(args.item, 'item'), runId: id(args.run, 'run'), model: str(args.model, 'model'), prompt: str(args.prompt, 'prompt'), size: str(args.size, 'size'), quality: str(args.quality, 'quality'),
        refs, parentId: args.parent === undefined ? null : id(args.parent, 'parent'), answers: Array.isArray(args.answers) ? args.answers.map((x) => id(x, 'a note')) : [],
        requestKey: str(args.request_key, 'request_key'), directedBy: agent.person, agentId: agent.id, agentName: agent.name, request: ctx?.request ?? null,
      }));
      return { ...out, shown: 'to the group only; nothing is public' };
    },
  },
  {
    name: 'group_view', title: 'See a picture of a working group', scope: 'read', writes: false, listed: inGroup,
    description: `Shows you one picture, as an image you can see (its long side ${WORKING_GROUPS.make.previewPx} px), with its recipe: a Version of the group (version: its number) or a published sheet (sheet: its version's id). Use it to check your own work and to choose references. Not Uploads, for now. Private to the group. Lead's agent only, for now.`,
    inputSchema: { type: 'object', properties: { group: { type: 'string' }, version: { type: 'number' }, sheet: { type: 'string' } }, required: ['group'], additionalProperties: false },
    run: async (agent, args) => {
      only(args, ['group', 'version', 'sheet']);
      // The lead's agent only in this release (Nate, 2026-12-13: "group_view: lead's agent only for this release").
      const group = groupArg(agent, args.group, true);
      if ((args.version === undefined) === (args.sheet === undefined)) throw new ToolInputError('say which picture: version (a number) or sheet (a published sheet\'s id), one of them');
      return await wrap(() => viewPicture(db(), group, args.version !== undefined ? { version: id(args.version, 'version') } : { sheet: text(args.sheet, 'sheet', 40) }));
    },
  },
  {
    name: 'group_read_card', title: 'Read a Design\'s or a Study\'s card', scope: 'read', writes: false, listed: inGroup,
    description: `Every Version of a Design's or a Study's written card, newest first. A Design's card: where it comes from ("From the book", "Builds on the book" or "Invented"; for the first two, each passage with the book's own words), why it's plausible and how the story uses it; a Study's card: its summary. Each part with its link and who wrote it (a member, or an agent with the model it named; an agent's words are DRAFT), and the notes on each Version (about the card, not the picture). A removed Version shows only its number, who wrote it and when. Links are as written: the site never opens them. Private to the group.`,
    inputSchema: { type: 'object', properties: { group: { type: 'string' }, design: { type: 'number', description: 'A Design\'s id.' }, study: { type: 'number', description: 'A Study\'s id.' } }, required: ['group'], additionalProperties: false },
    run: async (agent, args) => {
      only(args, ['group', 'design', 'study']);
      const group = groupArg(agent, args.group, false);
      const c = await wrap(() => cardOf(db(), group, cardTarget(args)));
      return { [c.kind]: c.label, versions: c.versions.map(cardForAgent), ...(c.versions.length ? {} : { none: 'No card yet.' }) };
    },
  },
  {
    name: 'group_add_card', title: 'Write the next Version of a Design\'s or a Study\'s card', scope: 'drafts', writes: true, counts: 'drafts', listed: inGroup,
    description: `Each Design and each Study of a working group has a short written card beside its pictures. This adds the card's next Version; earlier ones are never changed. A Design's card: origin, "book" (From the book) or "builds" (Builds on the book, when this edition extends it) with passages (1 to ${CL.passages} block ids, like "c4-b113", or "c4-b110–b114" for up to ${CL.rangeBlocks} blocks in a row; the site shows the book's own words for them), or "invented" with none; plausible (why it's plausible, up to ${CL.plausible} characters) with an optional plausible_link; story (how the story uses it, up to ${CL.story}) with an optional story_link. A Study's card: summary (up to ${CL.summary}) with an optional summary_link. Links: https, kept as written, never opened by the site; long research stays in the linked doc. Never type the book's words: ${CL.bookRun} words in a row from the book are refused, so cite the block. Give model (the model you are) and asked (what your person asked you, in their words): the card shows them, and what you write is labelled DRAFT. Each Version is whole: send every part; a part you send exactly as it is in the newest Version keeps its writer. answers: notes on this card (from group_read_notes, about "card") that this Version answers. Spends nothing, needs no Run, changes no picture. Private to the group. Lead's agent only.`,
    inputSchema: { type: 'object', properties: {
      group: { type: 'string' }, design: { type: 'number', description: 'A Design\'s id.' }, study: { type: 'number', description: 'A Study\'s id.' },
      origin: { type: 'string', enum: Object.keys(ORIGINS), description: 'A Design\'s card: "book", "builds" or "invented".' },
      passages: { type: 'array', items: { type: 'string' }, description: 'Block ids, for "book" and "builds".' },
      plausible: { type: 'string' }, plausible_link: { type: 'string' }, story: { type: 'string' }, story_link: { type: 'string' },
      summary: { type: 'string', description: 'A Study\'s card.' }, summary_link: { type: 'string' },
      model: { type: 'string', description: 'The model you are, as you would name it.' }, asked: { type: 'string', description: 'What your person asked you, in their words.' },
      answers: { type: 'array', items: { type: 'number' }, description: 'Notes on this card that this Version answers.' },
    }, required: ['group', 'model', 'asked'], additionalProperties: false },
    run: async (agent, args) => {
      only(args, ['group', 'design', 'study', 'origin', 'passages', 'plausible', 'plausible_link', 'story', 'story_link', 'summary', 'summary_link', 'model', 'asked', 'answers']);
      const group = groupArg(agent, args.group, true);
      const t = cardTarget(args);
      const answers = Array.isArray(args.answers) ? args.answers.map((x) => id(x, 'a note')) : [];
      const v = await wrap(() => addCard(db(), group, t,
        { origin: args.origin, passages: args.passages, plausible: args.plausible, plausibleLink: args.plausible_link, story: args.story, storyLink: args.story_link, summary: args.summary, summaryLink: args.summary_link },
        { person: agent.person, agent: { id: agent.id, name: agent.name, model: text(args.model, 'model', CL.agentModel), asked: text(args.asked, 'asked', CL.agentAsked) } }, 'newest', answers));
      const link = 'design' in t ? `${appUrl()}/groups/${group}/item/${t.design}` : `${appUrl()}/groups/${group}`;
      return { card: `card v${v.n}`, id: v.id, of: v.label, label: 'DRAFT', link, shown: 'to the group only; nothing is public' };
    },
  },
];
