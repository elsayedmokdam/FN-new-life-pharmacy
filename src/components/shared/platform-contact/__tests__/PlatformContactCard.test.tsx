import "@testing-library/jest-dom/vitest";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import { ar, en } from "@/i18n/dictionaries";
import PlatformContactCard from "../PlatformContactCard";
import type { PublicPlatformContact } from "@/services/types/settings_interface";

const sampleContact: PublicPlatformContact = {
  platformDisplayName: "New Life Support",
  platformDisplayNameAr: "دعم نيو لايف",
  workingHours: "Sat-Thu 9AM-6PM",
  workingHoursAr: "السبت-الخميس 9ص-6م",
  showOnSignInPage: true,
  hasAnyChannel: true,
  channels: {
    primaryPhone: {
      value: "+20 100 111 2222",
      normalized: "+201001112222",
      href: "tel:+201001112222",
    },
    whatsapp: {
      value: "+20 100 111 2222",
      digits: "201001112222",
      href: "https://wa.me/201001112222",
      hrefAr: "https://wa.me/201001112222",
    },
    supportEmail: {
      value: "support@newlife.eg",
      href: "mailto:support@newlife.eg",
    },
  },
};

describe("PlatformContactCard — Bilingual EN/AR & Channel Visibility", () => {
  it("renders enabled tel, WhatsApp, and mailto links in English", () => {
    render(
      <LocaleProvider locale="en" dict={en}>
        <PlatformContactCard contact={sampleContact} variant="full" />
      </LocaleProvider>,
    );

    expect(screen.getByText("New Life Support")).toBeInTheDocument();
    const phoneLink = screen.getByRole("link", { name: /Primary Phone/i });
    expect(phoneLink).toHaveAttribute("href", "tel:+201001112222");

    const waLink = screen.getByRole("link", { name: /WhatsApp Business/i });
    expect(waLink).toHaveAttribute("href", "https://wa.me/201001112222");

    const emailLink = screen.getByRole("link", { name: /support@newlife\.eg/i });
    expect(emailLink).toHaveAttribute("href", "mailto:support@newlife.eg");
  });

  it("renders Arabic localized platform display name & working hours in AR locale", () => {
    render(
      <LocaleProvider locale="ar" dict={ar}>
        <PlatformContactCard contact={sampleContact} variant="full" />
      </LocaleProvider>,
    );

    expect(screen.getByText("دعم نيو لايف")).toBeInTheDocument();
    expect(screen.getByText("السبت-الخميس 9ص-6م")).toBeInTheDocument();
  });

  it("hides compact variant completely when no channels are enabled", () => {
    const { container } = render(
      <LocaleProvider locale="en" dict={en}>
        <PlatformContactCard
          contact={{ showOnSignInPage: false, hasAnyChannel: false, channels: {} }}
          variant="compact"
        />
      </LocaleProvider>,
    );
    expect(container.firstChild).toBeNull();
  });
});
