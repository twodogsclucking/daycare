"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { RoleGate } from "@/components/RoleGate";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/components/providers/AuthProvider";
import { api } from "@/lib/api";
import { PostList, type PostListItem } from "@/components/PostList";
import { FilePicker } from "@/components/FilePicker";

interface ClassDetail {
  id: string;
  name: string;
  schoolId: string;
  teacherId: string | null;
  cctvUrl: string | null;
  school: { id: string; name: string };
  teacher: { id: string; email: string; role: string } | null;
}

function ClassDetailContent({ id }: { id: string }) {
  const { token, user } = useAuth();
  const [cls, setCls] = useState<ClassDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [postContent, setPostContent] = useState("");
  const [postImageUrl, setPostImageUrl] = useState<string | null>(null);
  const [isSubmittingPost, setIsSubmittingPost] = useState(false);
  const [posts, setPosts] = useState<PostListItem[]>([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [postsError, setPostsError] = useState(false);
  const [postsRefreshTick, setPostsRefreshTick] = useState(0);

  useEffect(() => {
    api
      .get<{ class: ClassDetail }>(`/classes/${id}`, token ?? undefined)
      .then((data) => setCls(data.class))
      .catch((err) => {
        setNotFound(true);
        toast.error(err instanceof Error ? err.message : "Could not load class");
      })
      .finally(() => setIsLoading(false));
  }, [id, token]);

  useEffect(() => {
    api
      .get<{ posts: PostListItem[] }>(`/classes/${id}/posts?limit=50`, token ?? undefined)
      .then((data) => setPosts(data.posts))
      .catch(() => setPostsError(true))
      .finally(() => setPostsLoading(false));
  }, [id, token, postsRefreshTick]);

  const handleSubmitPost = async () => {
    const trimmed = postContent.trim();
    if (trimmed.length === 0 || trimmed.length > 5000) {
      toast.error("Content must be 1-5000 characters");
      return;
    }
    setIsSubmittingPost(true);
    try {
      await api.post(
        "/posts",
        { classId: id, content: trimmed, ...(postImageUrl ? { imageUrl: postImageUrl } : {}) },
        token ?? undefined,
      );
      toast.success("Post published");
      setPostContent("");
      setPostImageUrl(null);
      setPostsRefreshTick((t) => t + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not publish post");
    } finally {
      setIsSubmittingPost(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center px-6">
          <Link href="/classes" className="text-sm text-muted-foreground hover:text-foreground">
            ← Classes
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-10">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : notFound || !cls ? (
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <p className="text-lg font-medium">Class not found</p>
            <Link href="/classes"><Button variant="outline">Back to classes</Button></Link>
          </div>
        ) : (
          <>
            <Card className="shadow-sm">
              <CardHeader className="pb-4">
                <CardTitle className="text-2xl font-bold">{cls.name}</CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="space-y-4">
                  <div className="flex justify-between border-b border-border/40 pb-3">
                    <dt className="text-sm font-medium text-muted-foreground">Class ID</dt>
                    <dd className="text-sm font-mono">{cls.id}</dd>
                  </div>
                  <div className="flex justify-between border-b border-border/40 pb-3">
                    <dt className="text-sm font-medium text-muted-foreground">School</dt>
                    <dd className="text-sm">{cls.school.name}</dd>
                  </div>
                  <div className="flex justify-between border-b border-border/40 pb-3">
                    <dt className="text-sm font-medium text-muted-foreground">Teacher</dt>
                    <dd className="text-sm">
                      {cls.teacher ? cls.teacher.email : <em className="text-muted-foreground">Unassigned</em>}
                    </dd>
                  </div>
                  <div className="flex justify-between pb-1">
                    <dt className="text-sm font-medium text-muted-foreground">CCTV URL</dt>
                    <dd className="text-sm">
                      {cls.cctvUrl ? cls.cctvUrl : <em className="text-muted-foreground">Not configured</em>}
                    </dd>
                  </div>
                </dl>
              </CardContent>
            </Card>

            {user?.role === "TEACHER" && cls.teacherId === user.id && (
              <Card className="mt-6 shadow-sm">
                <CardHeader className="pb-4">
                  <CardTitle className="text-lg font-semibold">New post</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-col gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="post-content">Content</Label>
                      <textarea
                        id="post-content"
                        value={postContent}
                        onChange={(e) => setPostContent(e.target.value)}
                        placeholder="Share an update with parents and your class…"
                        rows={4}
                        maxLength={5000}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      />
                      <p className="text-xs text-muted-foreground">{postContent.length} / 5000</p>
                    </div>
                    <FilePicker
                      token={token ?? ""}
                      onUploaded={(url) => setPostImageUrl(url)}
                      disabled={isSubmittingPost}
                    />
                    <Button
                      onClick={handleSubmitPost}
                      disabled={isSubmittingPost || postContent.trim().length === 0}
                      className="self-start"
                    >
                      {isSubmittingPost ? (
                        <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Publishing…</>
                      ) : (
                        "Publish post"
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            <section className="mt-6">
              <h2 className="mb-3 text-lg font-semibold">Posts</h2>
              {postsLoading ? (
                <div className="flex items-center justify-center py-6">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : postsError ? (
                <p className="text-sm text-muted-foreground">Could not load posts.</p>
              ) : (
                <PostList posts={posts} />
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

export default function ClassDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  return (
    <RoleGate allow={["SCHOOL_ADMIN", "TEACHER"]}>
      <ClassDetailContent id={id} />
    </RoleGate>
  );
}
