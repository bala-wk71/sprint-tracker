import type { McpServer } from "@modelcontextprotocol/server";
import { addActionItems, createPage, updatePage } from "@/app/(app)/notes/actions";
import { createClient, getUser } from "@/lib/supabase/server";
import {
  BODY_MAX,
  addNoteActionItemsInput,
  appendToNoteInput,
  appendedBody,
  createNoteInput,
  getNoteInput,
  isUuid,
  parseActionLines,
  searchNotesInput,
  snippetOf,
} from "../notesInput";
import { dayOrToday, fail, matchByName, ok } from "../shared";

// The notes workspace (note_pages), run as the user under its owner-only RLS
// policy. Reading, creating, adding to the end and filing action items only:
// nothing here deletes, moves or archives a page, and nothing writes
// enhanced_body, which belongs to the AI clean-up.

type Client = Awaited<ReturnType<typeof createClient>>;

type PageRow = { id: string; title: string; kind: string; parent_id: string | null; archived_at: string | null };

/** A page by id, or by title among the live pages (archived ones only by id). */
async function resolvePage(
  supabase: Client,
  ownerId: string,
  ref: string
): Promise<{ page: PageRow } | { error: string }> {
  if (isUuid(ref)) {
    const { data } = await supabase
      .from("note_pages")
      .select("id, title, kind, parent_id, archived_at")
      .eq("owner_id", ownerId)
      .eq("id", ref)
      .maybeSingle();
    return data ? { page: data } : { error: "No page with that id." };
  }
  const { data } = await supabase
    .from("note_pages")
    .select("id, title, kind, parent_id, archived_at")
    .eq("owner_id", ownerId)
    .is("archived_at", null)
    .order("updated_at", { ascending: false })
    .limit(1000);
  const found = matchByName(data ?? [], ref, (p) => p.title);
  if ("error" in found) {
    // A title list of every page is a lot to hand back; keep the error short.
    return { error: found.error.length > 600 ? `Nothing called "${ref}". Try search_notes.` : found.error };
  }
  return { page: found.match };
}

export function registerNotesTools(server: McpServer) {
  server.registerTool(
    "search_notes",
    {
      title: "Search notes",
      description:
        "Full-text search over the user's notes (titles and bodies), or the most recently changed pages when no query is given. Returns id, title, kind, parent, date and a short snippet. Archived pages are left out unless asked for.",
      inputSchema: searchNotesInput,
      annotations: { readOnlyHint: true },
    },
    async (a) => {
      const supabase = await createClient();
      const user = await getUser();
      if (!user) return fail("Not signed in.");
      const limit = a.limit ?? 10;

      let q = supabase
        .from("note_pages")
        .select("id, title, kind, parent_id, body, meeting_date, updated_at, archived_at")
        .eq("owner_id", user.id);
      if (!a.include_archived) q = q.is("archived_at", null);
      if (a.kind) q = q.eq("kind", a.kind);
      if (a.query) q = q.textSearch("search_vector", a.query, { type: "websearch", config: "english" });
      const { data, error } = await q.order("updated_at", { ascending: false }).limit(limit);
      if (error) return fail(error.message);
      const rows = data ?? [];

      const parentIds = [...new Set(rows.map((r) => r.parent_id).filter((id): id is string => Boolean(id)))];
      const parents = new Map<string, string>();
      if (parentIds.length) {
        const { data: ps } = await supabase.from("note_pages").select("id, title").eq("owner_id", user.id).in("id", parentIds);
        for (const p of ps ?? []) parents.set(p.id, p.title);
      }

      const what = a.query ? `matching "${a.query}"` : "changed most recently";
      return ok(`${rows.length} page(s) ${what}:`, rows.map((r) => ({
        id: r.id,
        title: r.title,
        kind: r.kind,
        parent: r.parent_id ? { id: r.parent_id, title: parents.get(r.parent_id) ?? null } : null,
        date: r.meeting_date ?? r.updated_at.slice(0, 10),
        archived: r.archived_at !== null,
        snippet: snippetOf(r.body ?? "", a.query),
      })));
    }
  );

  server.registerTool(
    "get_note",
    {
      title: "Get a note",
      description:
        "One page in full: its notes (body), the AI clean-up if there is one (enhanced_body, read-only), meeting date and attendees, its child pages and its action items.",
      inputSchema: getNoteInput,
      annotations: { readOnlyHint: true },
    },
    async (a) => {
      const supabase = await createClient();
      const user = await getUser();
      if (!user) return fail("Not signed in.");
      const found = await resolvePage(supabase, user.id, a.page);
      if ("error" in found) return fail(found.error);
      const id = found.page.id;

      const [page, children, items, parent] = await Promise.all([
        supabase
          .from("note_pages")
          .select("id, title, kind, parent_id, body, enhanced_body, meeting_date, attendees, archived_at, created_at, updated_at")
          .eq("owner_id", user.id)
          .eq("id", id)
          .single(),
        supabase
          .from("note_pages")
          .select("id, title, kind, meeting_date, archived_at")
          .eq("owner_id", user.id)
          .eq("parent_id", id)
          .order("position"),
        supabase
          .from("todo_tasks")
          .select("title, is_completed, due_date")
          .eq("owner_id", user.id)
          .eq("source_page_id", id)
          .order("position"),
        found.page.parent_id
          ? supabase.from("note_pages").select("id, title").eq("owner_id", user.id).eq("id", found.page.parent_id).maybeSingle()
          : Promise.resolve({ data: null }),
      ]);
      if (page.error || !page.data) return fail(page.error?.message ?? "Page not found.");
      const p = page.data;
      return ok(`"${p.title}":`, {
        id: p.id,
        title: p.title,
        kind: p.kind,
        parent: parent.data ?? null,
        meeting_date: p.meeting_date,
        attendees: p.attendees,
        archived: p.archived_at !== null,
        updated_at: p.updated_at,
        body: p.body,
        enhanced_body: p.enhanced_body,
        children: (children.data ?? []).map((c) => ({
          id: c.id,
          title: c.title,
          kind: c.kind,
          meeting_date: c.meeting_date,
          archived: c.archived_at !== null,
        })),
        action_items: (items.data ?? []).map((t) => ({ title: t.title, done: t.is_completed, due: t.due_date })),
      });
    }
  );

  server.registerTool(
    "create_note",
    {
      title: "Create a note",
      description:
        "Create a page with a title and markdown body, optionally under a parent page. A meeting is a single sitting (give meeting_date and attendees); meetings filed under a series are its occurrences.",
      inputSchema: createNoteInput,
    },
    async (a) => {
      const supabase = await createClient();
      const user = await getUser();
      if (!user) return fail("Not signed in.");

      let parentId: string | null = null;
      let parentTitle: string | null = null;
      if (a.parent) {
        const found = await resolvePage(supabase, user.id, a.parent);
        if ("error" in found) return fail(found.error);
        if (found.page.archived_at) return fail(`"${found.page.title}" is archived. Restore it in the app first.`);
        parentId = found.page.id;
        parentTitle = found.page.title;
      }
      const kind = a.kind ?? "page";
      if (kind !== "meeting" && (a.meeting_date || a.attendees))
        return fail("meeting_date and attendees are for meetings. Set kind to meeting.");

      const created = await createPage({
        title: a.title,
        parentId,
        kind,
        meetingDate: kind === "meeting" ? await dayOrToday(a.meeting_date) : undefined,
      });
      if (!created.ok) return fail(created.error);

      if (a.body || a.attendees) {
        const saved = await updatePage({ pageId: created.data.id, body: a.body, attendees: a.attendees });
        if (!saved.ok) return fail(`Created the page but couldn't save its notes: ${saved.error}`);
      }
      return ok(`Created ${kind} "${a.title}"${parentTitle ? ` under "${parentTitle}"` : ""}.`, { id: created.data.id });
    }
  );

  server.registerTool(
    "append_to_note",
    {
      title: "Add to a note",
      description:
        "Add markdown to the end of a page's notes, after a blank line. Nothing already written is changed. Safer than rewriting a page.",
      inputSchema: appendToNoteInput,
    },
    async (a) => {
      const supabase = await createClient();
      const user = await getUser();
      if (!user) return fail("Not signed in.");
      const found = await resolvePage(supabase, user.id, a.page);
      if ("error" in found) return fail(found.error);
      if (found.page.kind === "series")
        return fail(`"${found.page.title}" is a series and holds no notes of its own. Add to one of its meetings.`);

      // Read, append, and write only if nobody saved in between; one retry.
      for (let attempt = 0; attempt < 2; attempt++) {
        const { data: cur, error } = await supabase
          .from("note_pages")
          .select("body, updated_at")
          .eq("owner_id", user.id)
          .eq("id", found.page.id)
          .single();
        if (error || !cur) return fail(error?.message ?? "Page not found.");
        const body = appendedBody(cur.body ?? "", a.text);
        if (body.length > BODY_MAX) return fail("That would make the page longer than notes allow. Start a new page.");
        const { data: written, error: writeError } = await supabase
          .from("note_pages")
          .update({ body })
          .eq("owner_id", user.id)
          .eq("id", found.page.id)
          .eq("updated_at", cur.updated_at)
          .select("id");
        if (writeError) return fail(writeError.message);
        if (written && written.length > 0) return ok(`Added to "${found.page.title}".`, { id: found.page.id });
      }
      return fail("The page was being edited at the same time. Try again.");
    }
  );

  server.registerTool(
    "add_note_action_items",
    {
      title: "Add action items from a note",
      description:
        "Turn lines into to-dos filed under the page's section on the todo board, the same as Action items in the app. Items already on the page are skipped.",
      inputSchema: addNoteActionItemsInput,
    },
    async (a) => {
      const supabase = await createClient();
      const user = await getUser();
      if (!user) return fail("Not signed in.");
      const found = await resolvePage(supabase, user.id, a.page);
      if ("error" in found) return fail(found.error);

      const items = [
        ...(a.items ?? []).map((i) => ({ title: i.title, dueDate: i.due_date ?? null })),
        ...parseActionLines(a.lines ?? "").map((title) => ({ title, dueDate: null })),
      ];
      if (items.length === 0) return fail("No action items to add.");
      if (items.length > 50) return fail("At most 50 action items at a time.");

      const result = await addActionItems({ pageId: found.page.id, items });
      if (!result.ok) return fail(result.error);
      const { added, skipped } = result.data;
      return ok(
        `Added ${added} action item(s) from "${found.page.title}"${skipped ? `, skipped ${skipped} already there` : ""}.`
      );
    }
  );
}
