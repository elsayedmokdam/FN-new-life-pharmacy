"use client";

import Link from "next/link";
import { FiInbox } from "react-icons/fi";
import { FaArrowRight } from "react-icons/fa6";

interface IsEmptyProps {
  icon?: React.ReactNode;
  title?: string;
  description?: string;
  message?: string;
  links?: {
    label: string;
    href: string;
  }[];
}

export default function IsEmpty({
  icon,
  title,
  description,
  message,
  links = [],
}: IsEmptyProps) {
  if (message && !title && !description) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-card/50 px-4 py-12 text-center text-sm text-muted-foreground">
        <div className="text-2xl opacity-50">{icon ?? <FiInbox />}</div>
        <p>{message}</p>
      </div>
    );
  }

  return (
    <section className="flex w-full items-center justify-center px-4 py-14">
      <div className="flex w-full max-w-xl flex-col items-center text-center">
        <div className="mb-6 flex size-20 items-center justify-center rounded-full border border-border bg-muted shadow-sm">
          <div className="text-3xl text-muted-foreground">
            {icon ?? <FiInbox />}
          </div>
        </div>

        {title && (
          <h2 className="mb-2 text-2xl font-bold text-foreground">{title}</h2>
        )}

        {(description || message) && (
          <p className="mb-6 max-w-md text-sm leading-relaxed text-muted-foreground">
            {description ?? message}
          </p>
        )}

        {links.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-3">
            {links.map((link, index) => (
              <Link
                key={link.label}
                href={link.href}
                className={`group flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition ${
                  index === 0
                    ? "bg-main-color text-white hover:bg-main-color/90"
                    : "border border-border bg-card text-foreground hover:border-main-color hover:text-main-color"
                }`}
              >
                <span>{link.label}</span>
                <FaArrowRight className="rtl:rotate-180" />
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
