"use client";

export interface PostListAuthor {
  id: string;
  email: string;
  role: "SUPER_ADMIN" | "SCHOOL_ADMIN" | "TEACHER" | "PARENT";
}

export interface PostListItem {
  id: string;
  content: string;
  imageUrl: string | null;
  classId: string;
  authorId: string;
  createdAt: string;
  updatedAt: string;
  author?: PostListAuthor;
}

function formatPostDate(iso: string): string {
  return new Date(iso).toLocaleString();
}

export function PostList({ posts }: { posts: PostListItem[] }) {
  if (posts.length === 0) {
    return <p className="text-sm text-muted-foreground">No posts yet.</p>;
  }

  return (
    <ul className="flex flex-col gap-3">
      {posts.map((post) => (
        <li key={post.id} className="rounded-md border border-border/40 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {post.author?.email ?? "Unknown author"}
            </span>
            <span className="text-xs text-muted-foreground">{formatPostDate(post.createdAt)}</span>
          </div>
          <p className="mt-2 whitespace-pre-wrap text-sm">{post.content}</p>
          {post.imageUrl && (
            <img
              src={post.imageUrl}
              alt=""
              className="mt-2 max-h-64 w-full rounded border border-border/40 object-cover"
            />
          )}
        </li>
      ))}
    </ul>
  );
}
