"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { RoleGate } from "@/components/RoleGate";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/providers/AuthProvider";
import { api } from "@/lib/api";
import { PostList, type PostListItem } from "@/components/PostList";

interface StudentDetail {
  id: string;
  name: string;
  classId: string;
  parentId: string | null;
  class: { id: string; name: string };
}

function ClassFeedContent({ id }: { id: string }) {
  const { token } = useAuth();
  const [student, setStudent] = useState<StudentDetail | null>(null);
  const [studentLoading, setStudentLoading] = useState(true);
  const [studentNotFound, setStudentNotFound] = useState(false);
  const [posts, setPosts] = useState<PostListItem[]>([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [postsError, setPostsError] = useState(false);

  useEffect(() => {
    api
      .get<{ student: StudentDetail }>(`/students/${id}`, token ?? undefined)
      .then((data) => setStudent(data.student))
      .catch(() => setStudentNotFound(true))
      .finally(() => setStudentLoading(false));
  }, [id, token]);

  useEffect(() => {
    if (!student) return;
    api
      .get<{ posts: PostListItem[] }>(`/classes/${student.classId}/posts?limit=50`, token ?? undefined)
      .then((data) => setPosts(data.posts))
      .catch(() => setPostsError(true))
      .finally(() => setPostsLoading(false));
  }, [student, token]);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center px-6">
          <Link href={`/children/${id}`} className="text-sm text-muted-foreground hover:text-foreground">
            ← Back to child
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-10">
        {studentLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : studentNotFound || !student ? (
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <p className="text-lg font-medium">Child not found</p>
            <Link href="/children"><Button variant="outline">Back to my children</Button></Link>
          </div>
        ) : (
          <>
            <h1 className="text-2xl font-bold">{student.class.name}</h1>
            <p className="mt-1 text-sm text-muted-foreground">Posts for {student.name}&apos;s class</p>
            <section className="mt-6">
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

export default function ClassFeedPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <RoleGate allow={["PARENT"]}>
      <ClassFeedContent id={id} />
    </RoleGate>
  );
}
