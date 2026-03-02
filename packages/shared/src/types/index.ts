import { z } from 'zod';

// ============================================
// Enums — mirror Prisma enums
// ============================================

export const RoleSchema = z.enum([
  'SUPER_ADMIN',
  'ADMIN',
  'EDITOR',
  'AUTHOR',
  'CONTRIBUTOR',
  'SUBSCRIBER',
]);
export type Role = z.infer<typeof RoleSchema>;

export const PostStatusSchema = z.enum([
  'DRAFT',
  'PENDING_REVIEW',
  'PUBLISHED',
  'SCHEDULED',
  'ARCHIVED',
  'TRASH',
]);
export type PostStatus = z.infer<typeof PostStatusSchema>;

export const PostTypeSchema = z.enum([
  'POST',
  'PAGE',
  'PRODUCT',
  'EVENT',
  'NEWS',
  'PORTFOLIO',
  'CUSTOM',
]);
export type PostType = z.infer<typeof PostTypeSchema>;

export const CommentStatusSchema = z.enum(['PENDING', 'APPROVED', 'SPAM', 'TRASH']);
export type CommentStatus = z.infer<typeof CommentStatusSchema>;

export const TaxonomyTypeSchema = z.enum(['CATEGORY', 'TAG', 'CUSTOM']);
export type TaxonomyType = z.infer<typeof TaxonomyTypeSchema>;

export const MediaTypeSchema = z.enum(['IMAGE', 'VIDEO', 'AUDIO', 'DOCUMENT', 'OTHER']);
export type MediaType = z.infer<typeof MediaTypeSchema>;

export const ProviderSchema = z.enum([
  'EMAIL',
  'GOOGLE',
  'GITHUB',
  'APPLE',
  'FACEBOOK',
  'TWITTER',
]);
export type Provider = z.infer<typeof ProviderSchema>;

export const TokenTypeSchema = z.enum([
  'EMAIL_VERIFICATION',
  'PASSWORD_RESET',
  'API_KEY',
  'INVITATION',
  'AUTH_TOKEN',
]);
export type TokenType = z.infer<typeof TokenTypeSchema>;

// ============================================
// User — matches Prisma User model
// ============================================

export const UserSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  username: z.string().nullable(),
  displayName: z.string().nullable(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  avatar: z.string().nullable(),
  bio: z.string().nullable(),
  website: z.string().nullable(),
  locale: z.string(),
  timezone: z.string(),
  emailVerified: z.boolean(),
  isActive: z.boolean(),
  lastLoginAt: z.date().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type User = z.infer<typeof UserSchema>;

/** Safe subset of User for public API responses (no internal fields) */
export const UserPublicSchema = UserSchema.pick({
  id: true,
  email: true,
  username: true,
  displayName: true,
  firstName: true,
  lastName: true,
  avatar: true,
  bio: true,
});
export type UserPublic = z.infer<typeof UserPublicSchema>;

// ============================================
// Auth — sign up / sign in
// ============================================

export const SignUpSchema = z.object({
  email: z.string().email('Invalid email address'),
  username: z.string().min(3, 'Username must be at least 3 characters').optional(),
  displayName: z.string().min(2, 'Display name must be at least 2 characters').optional(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

export const SignInSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export type SignUpInput = z.infer<typeof SignUpSchema>;
export type SignInInput = z.infer<typeof SignInSchema>;

// ============================================
// Media — matches Prisma Media model (replaces old UploadSchema)
// ============================================

export const MediaSchema = z.object({
  id: z.string(),
  title: z.string(),
  filename: z.string(),
  filepath: z.string(),
  url: z.string().url(),
  mimetype: z.string(),
  type: MediaTypeSchema,
  size: z.number().int().nonnegative(),
  width: z.number().int().nullable(),
  height: z.number().int().nullable(),
  alt: z.string().nullable(),
  caption: z.string().nullable(),
  description: z.string().nullable(),
  authorId: z.string(),
  siteId: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type Media = z.infer<typeof MediaSchema>;

// ============================================
// Post — matches Prisma Post model
// ============================================

export const PostSchema = z.object({
  id: z.string(),
  title: z.string(),
  slug: z.string(),
  content: z.string().nullable(),
  excerpt: z.string().nullable(),
  status: PostStatusSchema,
  type: PostTypeSchema,
  featuredImage: z.string().nullable(),
  authorId: z.string(),
  siteId: z.string(),
  parentId: z.string().nullable(),
  menuOrder: z.number().int(),
  commentStatus: z.boolean(),
  commentCount: z.number().int(),
  viewCount: z.number().int(),
  publishedAt: z.date().nullable(),
  scheduledAt: z.date().nullable(),
  seoTitle: z.string().nullable(),
  seoDescription: z.string().nullable(),
  seoKeywords: z.string().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type Post = z.infer<typeof PostSchema>;

// ============================================
// Taxonomy — matches Prisma Taxonomy model
// ============================================

export const TaxonomySchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  type: TaxonomyTypeSchema,
  description: z.string().nullable(),
  parentId: z.string().nullable(),
  siteId: z.string(),
  sortOrder: z.number().int(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type Taxonomy = z.infer<typeof TaxonomySchema>;

// ============================================
// Comment — matches Prisma Comment model
// ============================================

export const CommentSchema = z.object({
  id: z.string(),
  content: z.string(),
  authorName: z.string().nullable(),
  authorEmail: z.string().nullable(),
  status: CommentStatusSchema,
  userId: z.string().nullable(),
  postId: z.string(),
  siteId: z.string(),
  parentId: z.string().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type Comment = z.infer<typeof CommentSchema>;

// ============================================
// Site — matches Prisma Site model
// ============================================

export const SiteSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  domain: z.string().nullable(),
  description: z.string().nullable(),
  logo: z.string().nullable(),
  favicon: z.string().nullable(),
  isActive: z.boolean(),
  isMain: z.boolean(),
  language: z.string(),
  timezone: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type Site = z.infer<typeof SiteSchema>;

// ============================================
// Pagination — reusable for list endpoints
// ============================================

export const PaginationInputSchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
});

export type PaginationInput = z.infer<typeof PaginationInputSchema>;

export const PaginatedResponseSchema = <T extends z.ZodTypeAny>(itemSchema: T) =>
  z.object({
    data: z.array(itemSchema),
    total: z.number().int(),
    page: z.number().int(),
    pageSize: z.number().int(),
    totalPages: z.number().int(),
  });
