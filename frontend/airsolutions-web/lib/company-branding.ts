import type { AuthMe, PlatformCompany } from "@/lib/types";

export const DEFAULT_PRIMARY_COLOR = "#08213D";
export const DEFAULT_SECONDARY_COLOR = "#12B8B2";

export interface CompanyBranding {
  logoUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
}

export function normalizeHexColor(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return null;
  }

  return trimmed.toLowerCase();
}

export function getBrandingFromAuth(me: AuthMe | null): CompanyBranding {
  return {
    logoUrl: me?.companyLogoUrl ?? null,
    primaryColor: normalizeHexColor(me?.companyPrimaryColor) ?? DEFAULT_PRIMARY_COLOR,
    secondaryColor: normalizeHexColor(me?.companySecondaryColor) ?? DEFAULT_SECONDARY_COLOR,
  };
}

export function getBrandingFromCompany(company: PlatformCompany | null): CompanyBranding {
  return {
    logoUrl: company?.logoUrl ?? null,
    primaryColor: normalizeHexColor(company?.primaryColor) ?? DEFAULT_PRIMARY_COLOR,
    secondaryColor: normalizeHexColor(company?.secondaryColor) ?? DEFAULT_SECONDARY_COLOR,
  };
}

export function applyCompanyBranding(branding: CompanyBranding) {
  const root = document.documentElement;
  root.style.setProperty("--primary", branding.primaryColor);
  root.style.setProperty("--secondary", branding.secondaryColor);
  root.style.setProperty("--primary-rgb", hexToRgbChannels(branding.primaryColor));
  root.style.setProperty("--secondary-rgb", hexToRgbChannels(branding.secondaryColor));

  let themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if (!themeColorMeta) {
    themeColorMeta = document.createElement("meta");
    themeColorMeta.setAttribute("name", "theme-color");
    document.head.appendChild(themeColorMeta);
  }

  themeColorMeta.setAttribute("content", branding.primaryColor);
}

function hexToRgbChannels(hex: string): string {
  const normalized = normalizeHexColor(hex) ?? DEFAULT_PRIMARY_COLOR;
  const red = Number.parseInt(normalized.slice(1, 3), 16);
  const green = Number.parseInt(normalized.slice(3, 5), 16);
  const blue = Number.parseInt(normalized.slice(5, 7), 16);
  return `${red} ${green} ${blue}`;
}
