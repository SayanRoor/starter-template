// Roles — matches Prisma Role enum
export const ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  ADMIN: 'ADMIN',
  EDITOR: 'EDITOR',
  AUTHOR: 'AUTHOR',
  CONTRIBUTOR: 'CONTRIBUTOR',
  SUBSCRIBER: 'SUBSCRIBER',
} as const;

export const POST_STATUSES = {
  DRAFT: 'DRAFT',
  PENDING_REVIEW: 'PENDING_REVIEW',
  PUBLISHED: 'PUBLISHED',
  SCHEDULED: 'SCHEDULED',
  ARCHIVED: 'ARCHIVED',
  TRASH: 'TRASH',
} as const;

export const POST_TYPES = {
  POST: 'POST',
  PAGE: 'PAGE',
  PRODUCT: 'PRODUCT',
  EVENT: 'EVENT',
  NEWS: 'NEWS',
  PORTFOLIO: 'PORTFOLIO',
  CUSTOM: 'CUSTOM',
} as const;

export const COMMENT_STATUSES = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  SPAM: 'SPAM',
  TRASH: 'TRASH',
} as const;

export const TAXONOMY_TYPES = {
  CATEGORY: 'CATEGORY',
  TAG: 'TAG',
  CUSTOM: 'CUSTOM',
} as const;

export const MEDIA_TYPES = {
  IMAGE: 'IMAGE',
  VIDEO: 'VIDEO',
  AUDIO: 'AUDIO',
  DOCUMENT: 'DOCUMENT',
  OTHER: 'OTHER',
} as const;

export const PROVIDERS = {
  EMAIL: 'EMAIL',
  GOOGLE: 'GOOGLE',
  GITHUB: 'GITHUB',
  APPLE: 'APPLE',
  FACEBOOK: 'FACEBOOK',
  TWITTER: 'TWITTER',
} as const;

export const TOKEN_TYPES = {
  EMAIL_VERIFICATION: 'EMAIL_VERIFICATION',
  PASSWORD_RESET: 'PASSWORD_RESET',
  API_KEY: 'API_KEY',
  INVITATION: 'INVITATION',
  AUTH_TOKEN: 'AUTH_TOKEN',
} as const;

export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  INTERNAL_SERVER_ERROR: 500,
} as const;

export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
export const ALLOWED_FILE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/pdf',
] as const;
