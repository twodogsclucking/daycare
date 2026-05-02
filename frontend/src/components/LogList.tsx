"use client";

export interface LogItem {
  id: string;
  type: "DROPOFF" | "PICKUP" | "NOTE";
  content: string;
  photoUrl: string | null;
  studentId: string;
  authorId: string;
  createdAt: string;
}

const TYPE_LABEL: Record<LogItem["type"], string> = {
  DROPOFF: "Drop-off",
  PICKUP: "Pick-up",
  NOTE: "Note",
};

function formatLogDate(iso: string): string {
  return new Date(iso).toLocaleString();
}

export function LogList({ logs }: { logs: LogItem[] }) {
  if (logs.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">No log entries yet.</p>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {logs.map((log) => (
        <li key={log.id} className="rounded-md border border-border/40 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {TYPE_LABEL[log.type]}
            </span>
            <span className="text-xs text-muted-foreground">{formatLogDate(log.createdAt)}</span>
          </div>
          <p className="mt-2 whitespace-pre-wrap text-sm">{log.content}</p>
          {log.photoUrl && (
            <img
              src={log.photoUrl}
              alt=""
              className="mt-2 max-h-64 w-full rounded border border-border/40 object-cover"
            />
          )}
        </li>
      ))}
    </ul>
  );
}
