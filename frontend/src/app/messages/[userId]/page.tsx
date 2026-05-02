"use client";

import { use, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { RoleGate } from "@/components/RoleGate";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/providers/AuthProvider";
import { api } from "@/lib/api";
import { MessageList, type MessageItem } from "@/components/MessageList";

function ConversationContent({ userId }: { userId: string }) {
  const { token, user } = useAuth();
  const currentUserId = user?.id ?? "";

  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const [content, setContent] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const threadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api
      .get<{ messages: MessageItem[] }>(`/messages/with/${userId}`, token ?? undefined)
      .then((data) => setMessages(data.messages))
      .catch((err) => {
        const msg = err instanceof Error ? err.message : "";
        if (msg === "Conversation not found") {
          setNotFound(true);
        } else {
          setError(true);
          toast.error(msg || "Could not load messages");
        }
      })
      .finally(() => setIsLoading(false));
  }, [token, userId, reloadTick]);

  // Scroll thread to bottom after messages load or after a send
  useEffect(() => {
    if (threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [messages.length]);

  const handleRetry = () => {
    setIsLoading(true);
    setError(false);
    setReloadTick((t) => t + 1);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) return;
    setIsSubmitting(true);
    try {
      await api.post<{ message: { id: string } }>(
        "/messages",
        { receiverId: userId, content: trimmed },
        token ?? undefined,
      );
      setContent("");
      toast.success("Message sent");
      setReloadTick((t) => t + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send message");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (messageId: string) => {
    if (!window.confirm("Delete this message? This cannot be undone.")) return;
    try {
      await api.delete(`/messages/${messageId}`, token ?? undefined);
      toast.success("Message deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete message");
    } finally {
      setReloadTick((t) => t + 1);
    }
  };

  // Derive counterparty from messages (empty thread = generic title until first send + refetch)
  const counterparty = messages.length > 0
    ? (messages[0].senderId === currentUserId ? messages[0].receiver : messages[0].sender)
    : null;
  const pageTitle = counterparty ? counterparty.email : "Conversation";

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-6">
          <Link href="/messages" className="text-sm text-muted-foreground hover:text-foreground">
            ← Messages
          </Link>
          <h1 className="truncate text-xl font-semibold tracking-tight">{pageTitle}</h1>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-6 py-6">
        {isLoading ? (
          <div className="flex flex-1 items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : notFound ? (
          <div className="flex flex-1 flex-col items-center gap-4 py-20 text-center">
            <p className="text-lg font-medium">Conversation not found</p>
            <p className="text-sm text-muted-foreground">
              This conversation does not exist or you do not share a student with this person.
            </p>
            <Link href="/messages">
              <Button variant="outline">Back to messages</Button>
            </Link>
          </div>
        ) : error ? (
          <div className="flex flex-1 flex-col items-center gap-4 py-20 text-center">
            <p className="text-muted-foreground">Could not load messages.</p>
            <Button variant="outline" onClick={handleRetry}>Retry</Button>
          </div>
        ) : (
          <>
            {/* Scrollable thread */}
            <div
              ref={threadRef}
              className="mb-4 flex-1 overflow-y-auto rounded-lg border border-border/40 p-4"
              style={{ maxHeight: "calc(100vh - 280px)" }}
            >
              <MessageList
                messages={messages}
                currentUserId={currentUserId}
                onDelete={handleDelete}
              />
            </div>

            {/* Send form */}
            <form onSubmit={handleSend} className="flex flex-col gap-2">
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Type a message…"
                rows={2}
                maxLength={2000}
                className="w-full resize-none rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              {content.length > 1900 && (
                <p className="text-right text-xs text-muted-foreground">{content.length}/2000</p>
              )}
              <Button
                type="submit"
                className="self-end"
                disabled={content.trim().length === 0 || isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Sending…
                  </>
                ) : (
                  "Send"
                )}
              </Button>
            </form>
          </>
        )}
      </main>
    </div>
  );
}

export default function ConversationPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { userId } = use(params);

  return (
    <RoleGate allow={["TEACHER", "PARENT"]}>
      <ConversationContent userId={userId} />
    </RoleGate>
  );
}
