import { useCallback, useState } from "react";
import { errorMessage, logout as apiLogout, requestMagicLink, tokenStore, verifyMagicLink } from "../services/api";

export type Auth = ReturnType<typeof useAuth>;

export function useAuth() {
  const [isLoggedIn, setIsLoggedIn] = useState(tokenStore.isLoggedIn);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendLink = useCallback(async (email: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await requestMagicLink(email);
      return res;
    } catch (e) {
      setError(errorMessage(e));
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const verify = useCallback(async (token: string) => {
    setLoading(true);
    setError(null);
    try {
      await verifyMagicLink(token);
      setIsLoggedIn(true);
      return true;
    } catch (e) {
      setError(errorMessage(e));
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const logoutUser = useCallback(async () => {
    await apiLogout();
    setIsLoggedIn(false);
  }, []);

  return { isLoggedIn, loading, error, sendLink, verify, logoutUser };
}
