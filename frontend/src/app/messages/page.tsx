"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { RoleGate } from "@/components/RoleGate";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/components/providers/AuthProvider";
import { api } from "@/lib/api";
import { type MessageItem } from "@/components/MessageList";

const ROLE_LABEL: Record<string, string> = {
  TEACHER: "Teacher",
  PARENT: "Parent",
};

interface Conversation {
  counterpartyId: string;
  counterparty: { id: string; email: string; role: string };
  lastMessage: MessageItem;
}

function MessagesContent() {
  const { token, user } = useAuth();
  const currentUserId = user?.id ?? "";

  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    api
      .get<{ messages: MessageItem[] }>("/messages/inbox", token ?? undefined)
      .then((data) => setMessages(data.messages))
      .catch((err) => {
        setError(true);
        toast.error(err instanceof Error ? err.message : "Could not load messages");
      })
      .finally(() => setIsLoading(false));
  }, [token, reloadTick]);

  const handleRetry = () => {
    setIsLoading(true);
    setError(false);
    setReloadTick((t) => t + 1);
  };

  // Group flat message list by counterparty (API returns desc — first occurrence per counterparty is most recent)
  const conversationMap = new Map<string, Conversation>();
  for (const msg of messages) {
    const counterpartyId = msg.senderId === currentUserId ? msg.receiverId : msg.senderId;
    const counterparty = msg.senderId === currentUserId ? msg.receiver : msg.sender;
    if (!conversationMap.has(counterpartyId)) {
      conversationMap.set(counterpartyId, { counterpartyId, counterparty, lastMessage: msg });
    }
  }
  const conversations = Array.from(conversationMap.values());

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-6">
          <Link href="/dashboard" className="text-sm text-muted-foreground hover:text-foreground">
            ← Dashboard
          </Link>
          <h1 className="text-xl font-semibold tracking-tight">Messages</h1>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-10">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <p className="text-muted-foreground">Could not load messages.</p>
            <Button variant="outline" onClick={handleRetry}>Retry</Button>
          </div>
        ) : conversations.length === 0 ? (
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <p className="text-lg font-medium">No conversations yet</p>
            <p className="text-sm text-muted-foreground">
              When a teacher or parent you share a student with sends you a message, it will appear here.
            </p>
            {user?.role === "PARENT" ? (
              <Link href="/children">
                <Button variant="outline">View my children</Button>
              </Link>
            ) : (
              <Link href="/my-students">
                <Button variant="outline">View my students</Button>
              </Link>
            )}
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {conversations.map(({ counterpartyId, counterparty, lastMessage }) => {
              const preview =
                (lastMessage.senderId === currentUserId ? "You: " : "") +
                (lastMessage.content.length > 80
                  ? lastMessage.content.slice(0, 80) + "…"
                  : lastMessage.content);
              const roleLabel = ROLE_LABEL[counterparty.role] ?? counterparty.role;

              return (
                <li key={counterpartyId}>
                  <Link href={`/messages/${counterpartyId}`}>
                    <Card className="transition-colors hover:bg-muted/40">
                      <CardContent className="flex items-center justify-between gap-4 p-4">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold">{counterparty.email}</span>
                            <span className="text-xs text-muted-foreground">{roleLabel}</span>
                          </div>
                          <p className="mt-0.5 truncate text-sm text-muted-foreground">{preview}</p>
                        </div>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {new Date(lastMessage.createdAt).toLocaleString()}
                        </span>
                      </CardContent>
                    </Card>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}

export default function MessagesPage() {
  return (
    <RoleGate allow={["TEACHER", "PARENT"]}>
      <MessagesContent />
    </RoleGate>
  );
}
