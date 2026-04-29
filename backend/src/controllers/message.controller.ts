import { Response } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth.middleware';
import { teacherParentShareStudent } from '../lib/ownership';
import { parsePageParam } from '../lib/pageParam';

const SAFE_USER_SELECT = { id: true, email: true, role: true } as const;

// Resolves (teacherId, parentId) from the sender/receiver pair.
// Returns null if the pair is not a TEACHER↔PARENT combination.
function resolvePair(
  senderId: string,
  senderRole: string,
  receiverId: string,
  receiverRole: string,
): { teacherId: string; parentId: string } | null {
  if (senderRole === 'TEACHER' && receiverRole === 'PARENT') {
    return { teacherId: senderId, parentId: receiverId };
  }
  if (senderRole === 'PARENT' && receiverRole === 'TEACHER') {
    return { teacherId: receiverId, parentId: senderId };
  }
  return null;
}

export async function sendMessage(req: AuthRequest, res: Response): Promise<void> {
  const { receiverId, content } = req.body as { receiverId?: unknown; content?: unknown };
  const { userId: senderId, role: senderRole } = req.user!;

  if (!receiverId || typeof receiverId !== 'string') {
    res.status(400).json({ error: 'receiverId is required' });
    return;
  }
  if (receiverId === senderId) {
    res.status(400).json({ error: 'Cannot send message to yourself' });
    return;
  }
  if (!content || typeof content !== 'string' || content.trim().length === 0 || content.trim().length > 2000) {
    res.status(400).json({ error: 'content must be 1-2000 characters' });
    return;
  }

  const receiver = await prisma.user.findUnique({ where: { id: receiverId }, select: { id: true, role: true } });
  if (!receiver) {
    res.status(404).json({ error: 'Recipient not found' });
    return;
  }

  const pair = resolvePair(senderId, senderRole, receiverId, receiver.role);
  if (!pair) {
    res.status(404).json({ error: 'Recipient not found' });
    return;
  }

  if (!(await teacherParentShareStudent(pair.teacherId, pair.parentId))) {
    res.status(404).json({ error: 'Recipient not found' });
    return;
  }

  const message = await prisma.message.create({
    data: { senderId, receiverId, content: content.trim() },
    select: { id: true, content: true, senderId: true, receiverId: true, createdAt: true, updatedAt: true },
  });

  res.status(201).json({ message });
}

export async function listConversation(req: AuthRequest, res: Response): Promise<void> {
  const { userId: myId, role: myRole } = req.user!;
  const otherId = req.params['userId'] as string;

  if (!otherId) {
    res.status(400).json({ error: 'userId is required' });
    return;
  }
  if (otherId === myId) {
    res.status(400).json({ error: 'Cannot list conversation with yourself' });
    return;
  }

  const other = await prisma.user.findUnique({ where: { id: otherId }, select: { id: true, role: true } });
  if (!other) {
    res.status(404).json({ error: 'Conversation not found' });
    return;
  }

  const pair = resolvePair(myId, myRole, otherId, other.role);
  if (!pair) {
    res.status(404).json({ error: 'Conversation not found' });
    return;
  }

  if (!(await teacherParentShareStudent(pair.teacherId, pair.parentId))) {
    res.status(404).json({ error: 'Conversation not found' });
    return;
  }

  const limit = parsePageParam(req.query['limit'], 50, 100);
  const offset = parsePageParam(req.query['offset'], 0, Number.MAX_SAFE_INTEGER);

  const messages = await prisma.message.findMany({
    where: {
      OR: [
        { senderId: myId, receiverId: otherId },
        { senderId: otherId, receiverId: myId },
      ],
    },
    orderBy: { createdAt: 'asc' },
    skip: offset,
    take: limit,
    include: {
      sender: { select: SAFE_USER_SELECT },
      receiver: { select: SAFE_USER_SELECT },
    },
  });

  res.json({ messages });
}

export async function listInbox(req: AuthRequest, res: Response): Promise<void> {
  const { userId } = req.user!;

  const limit = parsePageParam(req.query['limit'], 50, 100);
  const offset = parsePageParam(req.query['offset'], 0, Number.MAX_SAFE_INTEGER);

  const messages = await prisma.message.findMany({
    where: {
      OR: [{ senderId: userId }, { receiverId: userId }],
    },
    orderBy: { createdAt: 'desc' },
    skip: offset,
    take: limit,
    include: {
      sender: { select: SAFE_USER_SELECT },
      receiver: { select: SAFE_USER_SELECT },
    },
  });

  res.json({ messages });
}

export async function deleteMessage(req: AuthRequest, res: Response): Promise<void> {
  const messageId = req.params['id'] as string;
  const { userId } = req.user!;

  const msg = await prisma.message.findUnique({ where: { id: messageId }, select: { id: true, senderId: true } });

  if (!msg || msg.senderId !== userId) {
    res.status(404).json({ error: 'Message not found' });
    return;
  }

  await prisma.message.delete({ where: { id: messageId } });
  res.status(204).send();
}
