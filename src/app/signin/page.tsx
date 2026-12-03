import type { Metadata } from "next";
import { Suspense } from "react";
import SigninForm from "@/components/signin-form/SigninForm";

export const metadata: Metadata = { title: "Sign In" };

export default function SignInPage() {
  return (
    <Suspense>
      <SigninForm />
    </Suspense>
  );
}
