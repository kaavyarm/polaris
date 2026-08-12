import { useCallback, useState } from "react";
import { logout as apiLogout, requestMagicLink, tokenStore, verifyMagicLink } from "../services/api";

export function useAuth() {
  const [isLoggedIn, setIsLoggedIn] = useState(tokenStore.isLoggedIn);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const sendLink = useCallback(async (email) => {
    setLoading(true);
    setError(null);
    try {
      const res = await requestMagicLink(email);
      return res;
    } catch (e) {
      setError(e.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const verify = useCallback(async (token) => {
    setLoading(true);
    setError(null);
    try {
      await verifyMagicLink(token);
      setIsLoggedIn(true);
      return true;
    } catch (e) {
      setError(e.message);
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
