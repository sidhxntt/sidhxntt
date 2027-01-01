"use client";

import Link from "next/link";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useEffect, useState } from "react";
import { api } from "@nl-convex/_generated/api";
import type { SavedCard } from "@wiki/data";
import { BASE, convexConfigured, href } from "../lib/config";
import { formatDate, timeAgo } from "../lib/format";
import { SignInButton } from "./auth";
import { Avatar } from "./Avatar";
import { Cover } from "./Cover";
import { Skeleton, SkeletonRows } from "./Skeleton";

type Data = NonNullable<FunctionReturnType<typeof api.bookmarks.profile>>;
type Card = Data["liked"][number];
type Tab = "saved" | "liked" | "comments";

/** wikiCards: the address of the wiki's titles and covers. */
export function Profile({ wikiCards }: { wikiCards: string }) {
  if (!convexConfigured) {
    return (
      <div className="notice">
        <h1>Not connected yet</h1>
        <p>Profiles open once the newsletter is connected.</p>
      </div>
    );
  }
  return <Signed wikiCards={wikiCards} />;
}

function Signed({ wikiCards }: { wikiCards: string }) {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const data = useQuery(api.bookmarks.profile, isAuthenticated ? {} : "skip");
  const wiki = useWikiSaves(wikiCards, isAuthenticated);
  if (isLoading || (isAuthenticated && (data === undefined || wiki === undefined))) {
    return (
      <div role="status" aria-label="Loading your profile">
        <div className="profile__head">
          <Skeleton width="72px" height="72px" radius="50%" />
          <div style={{ display: "grid", gap: "0.6rem", flex: 1 }}>
            <Skeleton width="16rem" height="2.4rem" radius="10px" />
            <Skeleton width="12rem" height="0.9rem" />
          </div>
        </div>
        <SkeletonRows rows={3} height="7.5rem" />
      </div>
    );
  }
  if (!isAuthenticated || !data || !wiki) {
    return (
      <div className="notice">
        <h1>Your profile</h1>
        <p>Sign in with Google to see the posts and wiki pages you saved, what you liked and your comments.</p>
        <p>
          <SignInButton label="Sign in with Google" className="btn btn--primary" />
        </p>
      </div>
    );
  }
  return <Page data={data} wiki={wiki} />;
}

type WikiSaved = SavedCard & { path: string; savedAt: number };

/** The reader's saved wiki pages; undefined while they load. Convex only knows
 *  their addresses, so the rest comes from the wiki's own file. */
function useWikiSaves(url: string, signedIn: boolean): WikiSaved[] | undefined {
  const saves = useQuery(api.wikiSaves.list, signedIn ? {} : "skip");
  const [cards, setCards] = useState<Record<string, SavedCard>>();
  const needed = !!saves?.length;
  useEffect(() => {
    if (!needed) return;
    let on = true;
    fetch(url)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .catch(() => ({})) // the rest of the profile still works
      .then((all) => on && setCards(all));
    return () => {
      on = false;
    };
  }, [url, needed]);
  if (!saves || (needed && !cards)) return undefined;
  return saves.flatMap((s) => (cards?.[s.path] ? [{ ...cards[s.path], ...s }] : []));
}

function Page({ data, wiki }: { data: Data; wiki: WikiSaved[] }) {
  const [tab, setTab] = useState<Tab>("saved");
  const counts: Record<Tab, number> = { saved: data.saved.length + wiki.length, liked: data.liked.length, comments: data.comments.length };
  const label: Record<Tab, string> = { saved: "Saved", liked: "Liked", comments: "Comments" };
  return (
    <>
      <header className="profile__head">
        <Avatar name={data.name} image={data.image} size={72} />
        <div>
          <h1 className="profile__name">{data.name}</h1>
          <p className="meta">
            {data.email ? `${data.email}, ` : ""}reading since {formatDate(data.joinedAt)}
          </p>
        </div>
      </header>

      <div className="tabs" role="tablist" aria-label="Your activity">
        {(Object.keys(label) as Tab[]).map((id) => (
          <button
            key={id}
            id={`ptab-${id}`}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls="profile-panel"
            onClick={() => setTab(id)}
          >
            {label[id]}
            <span className="tabs__count">{counts[id]}</span>
          </button>
        ))}
      </div>

      <div id="profile-panel" role="tabpanel" aria-labelledby={`ptab-${tab}`}>
        {tab === "saved" && <Saved posts={data.saved} wiki={wiki} />}
        {tab === "liked" &&
          (data.liked.length ? (
            <CardList cards={data.liked} />
          ) : (
            <Empty title="No likes yet" text="Like a post and it shows up here." />
          ))}
        {tab === "comments" && <Comments comments={data.comments} />}
      </div>
    </>
  );
}

function Empty({ title, text, wiki = false }: { title: string; text: string; wiki?: boolean }) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      <p>{text}</p>
      <p className="empty__go">
        <Link className="btn" href={BASE}>
          Browse the newsletter
        </Link>
        {wiki && (
          <a className="btn" href="/wiki">
            Browse the wiki
          </a>
        )}
      </p>
    </div>
  );
}

function meta(card: Card) {
  return [formatDate(card.publishedAt), card.readingMinutes ? `${card.readingMinutes} min read` : ""]
    .filter(Boolean)
    .join(", ");
}

function PostRow({ card: c }: { card: Card }) {
  return (
    <Link className="row" href={href(c.path)}>
      <Cover url={c.coverUrl} title={c.title} />
      <span className="row__text">
        {(c.topic || c.kind === "series") && <span className="meta">{c.kind === "series" ? "Series" : c.topic}</span>}
        <span className="row__title">{c.title}</span>
        <span className="meta">{meta(c)}</span>
      </span>
    </Link>
  );
}

function WikiRow({ page }: { page: WikiSaved }) {
  const plain = page.cover.startsWith("#");
  return (
    // the wiki is a document of its own, so this is a plain link
    <a className="row" href={`/wiki/${page.path}`}>
      {plain ? (
        <span className="cover cover--icon" style={{ background: page.cover }} aria-hidden="true">
          {page.icon}
        </span>
      ) : (
        <Cover url={page.cover} title={page.title} />
      )}
      <span className="row__text">
        <span className="meta">{page.from}</span>
        <span className="row__title">{page.title}</span>
        <span className="meta">{page.minutes} min read</span>
      </span>
    </a>
  );
}

function CardList({ cards }: { cards: Card[] }) {
  return (
    <ul className="profile-list">
      {cards.map((c) => (
        <li key={c.id} className="profile-item">
          <PostRow card={c} />
        </li>
      ))}
    </ul>
  );
}

// Posts and wiki pages in one list, the latest saved first.
function Saved({ posts, wiki }: { posts: Data["saved"]; wiki: WikiSaved[] }) {
  const removePost = useMutation(api.bookmarks.toggle).withOptimisticUpdate((store, { postId }) => {
    const page = store.getQuery(api.bookmarks.profile, {});
    if (page) store.setQuery(api.bookmarks.profile, {}, { ...page, saved: page.saved.filter((c) => c.id !== postId) });
  });
  const setWiki = useMutation(api.wikiSaves.set).withOptimisticUpdate((store, { path }) => {
    const list = store.getQuery(api.wikiSaves.list, {});
    if (list) store.setQuery(api.wikiSaves.list, {}, list.filter((s) => s.path !== path));
  });
  if (posts.length + wiki.length === 0) {
    return <Empty wiki title="Nothing saved yet" text="Use Save on any post or wiki page to keep it here for later." />;
  }
  const items = [
    ...posts.map((c) => ({ key: c.id as string, title: c.title, savedAt: c.savedAt ?? 0, row: <PostRow card={c} />, remove: () => removePost({ postId: c.id }) })),
    ...wiki.map((p) => ({ key: p.path, title: p.title, savedAt: p.savedAt, row: <WikiRow page={p} />, remove: () => setWiki({ path: p.path, saved: false }) })),
  ].sort((a, b) => b.savedAt - a.savedAt);
  return (
    <ul className="profile-list">
      {items.map((i) => (
        <li key={i.key} className="profile-item">
          {i.row}
          <button type="button" className="btn btn--small btn--ghost profile-item__action" aria-label={`Remove ${i.title} from saved`} onClick={() => void i.remove()}>
            Remove
          </button>
        </li>
      ))}
    </ul>
  );
}

function Comments({ comments }: { comments: Data["comments"] }) {
  if (comments.length === 0) {
    return <Empty title="No comments yet" text="Join a discussion under any post." />;
  }
  return (
    <ul className="mod-list">
      {comments.map((c) => (
        <li key={c.id} className="mod">
          <p className="meta">
            On <Link href={`${href(c.post.path)}#comments`}>{c.post.title}</Link>, {timeAgo(c.createdAt)}
          </p>
          <p>{c.body}</p>
          {(c.likeCount > 0 || c.replyCount > 0) && (
            <p className="meta">
              {[
                c.likeCount ? `${c.likeCount} ${c.likeCount === 1 ? "like" : "likes"}` : "",
                c.replyCount ? `${c.replyCount} ${c.replyCount === 1 ? "reply" : "replies"}` : "",
              ]
                .filter(Boolean)
                .join(", ")}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}
