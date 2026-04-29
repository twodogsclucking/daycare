import { Response } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth.middleware';
import { userTeachesClass } from '../lib/ownership';
import { parsePageParam } from '../lib/pageParam';

const SAFE_AUTHOR_SELECT = { id: true, email: true, role: true } as const;

// Mirrors isClassVisible in class.controller.ts exactly — duplicated per YAGNI (second caller)
async function isClassVisible(
  cls: { id: string; teacherId: string | null; school: { superAdminId: string } },
  userId: string,
  role: string,
): Promise<boolean> {
  if (role === 'SUPER_ADMIN') return true;
  if (role === 'SCHOOL_ADMIN') return cls.school.superAdminId === userId;
  if (role === 'TEACHER') return cls.teacherId === userId;
  // PARENT
  const count = await prisma.student.count({ where: { classId: cls.id, parentId: userId } });
  return count > 0;
}

export async function createPost(req: AuthRequest, res: Response): Promise<void> {
  const { classId, content, imageUrl } = req.body as {
    classId?: unknown;
    content?: unknown;
    imageUrl?: unknown;
  };

  if (!classId || typeof classId !== 'string') {
    res.status(400).json({ error: 'classId is required' });
    return;
  }
  if (!content || typeof content !== 'string' || content.trim().length === 0 || content.trim().length > 5000) {
    res.status(400).json({ error: 'content must be 1-5000 characters' });
    return;
  }
  if (imageUrl !== undefined && typeof imageUrl !== 'string') {
    res.status(400).json({ error: 'imageUrl must be a string' });
    return;
  }

  const cls = await prisma.class.findUnique({ where: { id: classId }, select: { id: true } });
  if (!cls || !(await userTeachesClass(req.user!.userId, classId))) {
    res.status(404).json({ error: 'Class not found' });
    return;
  }

  const post = await prisma.post.create({
    data: {
      classId,
      content: content.trim(),
      imageUrl: imageUrl ?? null,
      authorId: req.user!.userId,
    },
    select: { id: true, content: true, imageUrl: true, classId: true, authorId: true, createdAt: true, updatedAt: true },
  });

  res.status(201).json({ post });
}

export async function listPostsForClass(req: AuthRequest, res: Response): Promise<void> {
  const { userId, role } = req.user!;
  const classId = req.params['id'] as string;

  if (!classId) {
    res.status(400).json({ error: 'classId is required' });
    return;
  }

  const cls = await prisma.class.findUnique({
    where: { id: classId },
    select: { id: true, teacherId: true, school: { select: { superAdminId: true } } },
  });

  if (!cls) {
    res.status(404).json({ error: 'Class not found' });
    return;
  }

  if (!(await isClassVisible(cls, userId, role))) {
    res.status(404).json({ error: 'Class not found' });
    return;
  }

  const limit = parsePageParam(req.query['limit'], 50, 100);
  const offset = parsePageParam(req.query['offset'], 0, Number.MAX_SAFE_INTEGER);

  const posts = await prisma.post.findMany({
    where: { classId },
    orderBy: { createdAt: 'desc' },
    take: limit,
    skip: offset,
    select: {
      id: true,
      content: true,
      imageUrl: true,
      classId: true,
      authorId: true,
      createdAt: true,
      updatedAt: true,
      author: { select: SAFE_AUTHOR_SELECT },
    },
  });

  res.json({ posts });
}

export async function getPost(req: AuthRequest, res: Response): Promise<void> {
  const { userId, role } = req.user!;
  const postId = req.params['id'] as string;

  const post = await prisma.post.findUnique({
    where: { id: postId },
    include: {
      author: { select: SAFE_AUTHOR_SELECT },
      class: { select: { id: true, teacherId: true, school: { select: { superAdminId: true } } } },
    },
  });

  if (!post) {
    res.status(404).json({ error: 'Post not found' });
    return;
  }

  if (!(await isClassVisible(post.class, userId, role))) {
    res.status(404).json({ error: 'Post not found' });
    return;
  }

  const { class: _cls, ...postData } = post;
  res.json({ post: postData });
}

export async function updatePost(req: AuthRequest, res: Response): Promise<void> {
  const { content, imageUrl } = req.body as { content?: unknown; imageUrl?: unknown };

  if (content === undefined && imageUrl === undefined) {
    res.status(400).json({ error: 'No updatable fields provided' });
    return;
  }
  if (content !== undefined && (typeof content !== 'string' || content.trim().length === 0 || content.trim().length > 5000)) {
    res.status(400).json({ error: 'content must be 1-5000 characters' });
    return;
  }
  if (imageUrl !== undefined && imageUrl !== null && typeof imageUrl !== 'string') {
    res.status(400).json({ error: 'imageUrl must be a string or null' });
    return;
  }

  const postId = req.params['id'] as string;
  const post = await prisma.post.findUnique({ where: { id: postId }, select: { id: true, authorId: true } });

  if (!post || post.authorId !== req.user!.userId) {
    res.status(404).json({ error: 'Post not found' });
    return;
  }

  const updated = await prisma.post.update({
    where: { id: postId },
    data: {
      ...(content !== undefined && { content: (content as string).trim() }),
      ...(imageUrl !== undefined && { imageUrl: imageUrl as string | null }),
    },
    select: { id: true, content: true, imageUrl: true, classId: true, authorId: true, createdAt: true, updatedAt: true },
  });

  res.json({ post: updated });
}

export async function deletePost(req: AuthRequest, res: Response): Promise<void> {
  const postId = req.params['id'] as string;
  const post = await prisma.post.findUnique({ where: { id: postId }, select: { id: true, authorId: true } });

  if (!post || post.authorId !== req.user!.userId) {
    res.status(404).json({ error: 'Post not found' });
    return;
  }

  await prisma.post.delete({ where: { id: postId } });
  res.status(204).send();
}
