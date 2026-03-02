/**
 * Ambient type declarations for backend types that leak into frontend
 * through tRPC AppRouter type resolution.
 *
 * These are minimal stubs — they don't need to be accurate,
 * just enough to satisfy the type checker.
 */
declare namespace Express {
  // biome-ignore lint/suspicious/noEmptyInterface: stub for type-check
  interface Request {}
  namespace Multer {
    interface File {
      fieldname: string;
      originalname: string;
      encoding: string;
      mimetype: string;
      size: number;
      buffer: Buffer;
    }
  }
}
