import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { currentUser, requireUser } from "./lib";

// Wiki pages a reader saved to read later. The wiki itself isn't in Convex
// (extensions/wiki), so a save is only the page's address; the profile gets the
// title and cover from the wiki's own files and leaves out pages that are gone.

const MAX_SAVES = 500;
// "<book>/<page>", as in /wiki/system-design/load-balancer
const PATH = /^[a-z0-9-]{1,60}\/[a-z0-9-]{1,120}$/;

export const set = mutation({
  args: { path: v.string(), saved: v.boolean() },
  handler: async (ctx, { path, saved }) => {
    const user = await requireUser(ctx);
    if (!PATH.test(path)) throw new ConvexError("That isn't a page of the wiki.");
    const existing = await ctx.db
      .query("wikiSaves")
      .withIndex("by_user_and_path", (q) => q.eq("userId", user._id).eq("path", path))
      .unique();
    if (existing && !saved) await ctx.db.delete(existing._id);
    if (!existing && saved) {
      const all = await ctx.db
        .query("wikiSaves")
        .withIndex("by_user", (q) => q.eq("userId", user._id))
        .take(MAX_SAVES);
      if (all.length >= MAX_SAVES) throw new ConvexError(`You can save up to ${MAX_SAVES} pages.`);
      await ctx.db.insert("wikiSaves", { userId: user._id, path });
    }
    return null;
  },
});

export const isSaved = query({
  args: { path: v.string() },
  handler: async (ctx, { path }) => {
    const user = await currentUser(ctx);
    if (!user) return false;
    const row = await ctx.db
      .query("wikiSaves")
      .withIndex("by_user_and_path", (q) => q.eq("userId", user._id).eq("path", path))
      .unique();
    return row !== null;
  },
});

/** The signed-in reader's saved pages, newest first. */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const user = await currentUser(ctx);
    if (!user) return [];
    const rows = await ctx.db
      .query("wikiSaves")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .order("desc")
      .take(MAX_SAVES);
    return rows.map((r) => ({ path: r.path, savedAt: r._creationTime }));
  },
});
