import type { Metadata } from "next";
import { Suspense } from "react";
import SigninForm from "@/components/signin-form/SigninForm";

export const metadata: Metadata = {
  title: "Sign In | New Life Pharmacy System",
  description:
    "Sign in to your pharmacy management dashboard or contact platform administration to subscribe.",
};

export default function SignInPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background">
          <div className="size-8 animate-spin rounded-full border-2 border-main-color border-t-transparent" />
        </div>
      }
    >
      <SigninForm />
    </Suspense>
  );
}
