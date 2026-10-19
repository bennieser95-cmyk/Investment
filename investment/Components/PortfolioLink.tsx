"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { authClient } from "@/lib/auth/client";
import { canAccessPortfolio } from "@/lib/auth/portfolio-access";

export function PortfolioLink(props: Omit<ComponentProps<typeof Link>, "href">) {
  const { data: session, isPending, error } = authClient.useSession();

  if (isPending || error || !canAccessPortfolio(session?.user)) {
    return null;
  }

  return <Link {...props} href="/portfolio" />;
}
