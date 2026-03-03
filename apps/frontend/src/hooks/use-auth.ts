'use client';

import { setSessionCookie } from '@/lib/cookies';
import { useAuthStore } from '@/lib/store';
import { trpc } from '@/lib/trpc';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export function useAuth() {
  const { user, isAuthenticated, setUser, logout: clearStore } = useAuthStore();

  const meQuery = trpc.auth.me.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
    enabled: !isAuthenticated,
  });

  useEffect(() => {
    if (meQuery.data && !isAuthenticated) {
      setUser(meQuery.data);
    }
  }, [meQuery.data, isAuthenticated, setUser]);

  const signUpMutation = trpc.auth.signUp.useMutation();
  const signInMutation = trpc.auth.signIn.useMutation();
  const signOutMutation = trpc.auth.signOut.useMutation();

  const signUp = async (input: { email: string; password: string; displayName?: string }) => {
    const result = await signUpMutation.mutateAsync(input);
    setSessionCookie(
      result.sessionCookie.name,
      result.sessionCookie.value,
      result.sessionCookie.attributes
    );
    setUser(result.user);
    return result;
  };

  const signIn = async (input: { email: string; password: string }) => {
    const result = await signInMutation.mutateAsync(input);
    setSessionCookie(
      result.sessionCookie.name,
      result.sessionCookie.value,
      result.sessionCookie.attributes
    );
    setUser(result.user);
    return result;
  };

  const signOut = async () => {
    const result = await signOutMutation.mutateAsync();
    setSessionCookie(
      result.sessionCookie.name,
      result.sessionCookie.value,
      result.sessionCookie.attributes
    );
    clearStore();
  };

  return {
    user,
    isAuthenticated,
    isLoading: meQuery.isLoading,
    signUp,
    signIn,
    signOut,
    signUpError: signUpMutation.error,
    signInError: signInMutation.error,
    isSigningUp: signUpMutation.isLoading,
    isSigningIn: signInMutation.isLoading,
    isSigningOut: signOutMutation.isLoading,
  };
}

export function useRequireAuth() {
  const router = useRouter();
  const auth = useAuth();

  useEffect(() => {
    if (!auth.isLoading && !auth.isAuthenticated) {
      router.replace('/sign-in');
    }
  }, [auth.isLoading, auth.isAuthenticated, router]);

  return auth;
}
