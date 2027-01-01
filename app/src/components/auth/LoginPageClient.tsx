"use client";

import { useEffect } from "react";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { LoadingAnimation } from "@/components/ui/LoadingAnimation";
import { useAuth } from "@/context/AuthContext";

interface LoginPageClientProps {
  authenticatedDestination: string;
  defaultMode: "login" | "signup";
}

export function LoginPageClient({
  authenticatedDestination,
  defaultMode,
}: LoginPageClientProps) {
  const { user } = useAuth();

  useEffect(() => {
    if (user) {
      window.location.href = authenticatedDestination;
    }
  }, [authenticatedDestination, user]);

  if (user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ui-bg">
        <LoadingAnimation />
      </div>
    );
  }

  return <AuthScreen defaultMode={defaultMode} />;
}
