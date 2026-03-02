import { Lucia } from 'lucia';
import { PrismaAdapter } from '@lucia-auth/adapter-prisma';
import { PrismaClient } from '@prisma/client';

export const LUCIA_PROVIDER = 'LUCIA_PROVIDER';

export function createLucia(prisma: PrismaClient): Lucia {
  const adapter = new PrismaAdapter(prisma.session, prisma.user);

  return new Lucia(adapter, {
    sessionCookie: {
      name: 'session',
      expires: false,
      attributes: {
        secure: process.env.NODE_ENV === 'production',
      },
    },
    getUserAttributes: (attributes) => {
      return {
        email: attributes.email,
        displayName: attributes.displayName,
        username: attributes.username,
      };
    },
  });
}

declare module 'lucia' {
  interface Register {
    Lucia: ReturnType<typeof createLucia>;
    DatabaseUserAttributes: DatabaseUserAttributes;
  }
}

interface DatabaseUserAttributes {
  email: string;
  displayName: string | null;
  username: string | null;
}
