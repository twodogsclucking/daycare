export interface MessageItem {
  id: string;
  content: string;
  senderId: string;
  receiverId: string;
  createdAt: string;
  updatedAt: string;
  sender: { id: string; email: string; role: string };
  receiver: { id: string; email: string; role: string };
}

interface MessageListProps {
  messages: MessageItem[];
  currentUserId: string;
  onDelete?: (messageId: string) => void;
}

export function MessageList({ messages, currentUserId, onDelete }: MessageListProps) {
  if (messages.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">No messages yet. Send the first one below.</p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {messages.map((msg) => {
        const isSelf = msg.senderId === currentUserId;
        return (
          <div key={msg.id} className={`flex flex-col max-w-[70%] ${isSelf ? "ml-auto items-end" : "mr-auto items-start"}`}>
            <div
              className={`px-4 py-2 ${
                isSelf
                  ? "bg-primary text-primary-foreground rounded-2xl rounded-br-sm"
                  : "bg-muted rounded-2xl rounded-bl-sm"
              }`}
            >
              <p className="whitespace-pre-wrap break-words">{msg.content}</p>
            </div>
            <span className="mt-0.5 text-xs text-muted-foreground">
              {new Date(msg.createdAt).toLocaleString()}
            </span>
            {onDelete && isSelf && (
              <button
                type="button"
                onClick={() => onDelete(msg.id)}
                className="mt-0.5 text-xs text-muted-foreground hover:text-destructive"
              >
                Delete
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
