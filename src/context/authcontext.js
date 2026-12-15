"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  SessionProvider,
  signIn,
  signOut,
  useSession,
} from "next-auth/react";

const AuthContext = createContext({
  user: null,
  authReady: false,
  loading: true,
  oauthProviders: { google: false, github: false },
  loginWithEmail: async () => {},
  signupWithEmail: async () => {},
  signInWithGoogle: async () => {},
  signInWithGithub: async () => {},
  refreshUser: async () => {},
  logout: async () => {},
});

function AuthStateManager({ children }) {
  const router = useRouter();
  const { status: sessionStatus } = useSession();
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [oauthProviders, setOauthProviders] = useState({
    google: false,
    github: false,
  });

  const refreshUser = useCallback(async () => {
    try {
      const headers = {};
      try {
        const token = localStorage.getItem("accessToken");
        if (token) headers.Authorization = `Bearer ${token}`;
      } catch {
        // ignore storage errors
      }

      const res = await fetch("/api/auth/me", {
        method: "GET",
        headers,
        credentials: "include",
        cache: "no-store",
      });
      const data = await res.json();
      if (data?.oauthProviders) {
        setOauthProviders(data.oauthProviders);
      }
      if (data?.accessToken) {
        try {
          localStorage.setItem("accessToken", data.accessToken);
        } catch {
          // ignore
        }
      }
      setUser(data?.user || null);
      return data?.user || null;
    } catch {
      setUser(null);
      return null;
    } finally {
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    if (sessionStatus !== "loading") {
      refreshUser();
    }
  }, [sessionStatus, refreshUser]);

  const loginWithEmail = async (email, password) => {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.message || data?.error || "Login failed");
    }
    if (data?.accessToken) {
      try {
        localStorage.setItem("accessToken", data.accessToken);
      } catch {
        // ignore
      }
    }
    setUser(data.user);
    setAuthReady(true);
    return data.user;
  };

  const signupWithEmail = async ({
    firstName,
    lastName,
    email,
    password,
    confirmPassword,
    agreeToTerms,
  }) => {
    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        firstName,
        lastName,
        email,
        password,
        confirmPassword,
        agreeToTerms,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.message || data?.error || "Signup failed");
    }
    if (data?.accessToken) {
      try {
        localStorage.setItem("accessToken", data.accessToken);
      } catch {
        // ignore
      }
    }
    setUser(data.user);
    setAuthReady(true);
    return data.user;
  };

  const signInWithGoogle = async () => {
    if (!oauthProviders.google) {
      throw new Error(
        "Google OAuth is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env."
      );
    }
    await signIn("google", { callbackUrl: "/dashboard" });
  };

  const signInWithGithub = async () => {
    if (!oauthProviders.github) {
      throw new Error(
        "GitHub OAuth is not configured yet. Add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET to .env."
      );
    }
    await signIn("github", { callbackUrl: "/dashboard" });
  };

  const logout = async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } catch {
      // ignore network error on logout
    }
    try {
      localStorage.removeItem("accessToken");
    } catch {
      // ignore
    }
    await signOut({ redirect: false }).catch(() => {});
    setUser(null);
    router.push("/auth/login");
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        loading: !authReady,
        oauthProviders,
        loginWithEmail,
        signupWithEmail,
        signInWithGoogle,
        signInWithGithub,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const AuthProvider = ({ children }) => {
  return (
    <SessionProvider>
      <AuthStateManager>{children}</AuthStateManager>
    </SessionProvider>
  );
};

export const useAuth = () => useContext(AuthContext);
