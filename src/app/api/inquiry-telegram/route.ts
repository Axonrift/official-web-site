import { NextResponse } from "next/server";
import { site } from "@/lib/site";

interface InquiryPayload {
  name?: unknown;
  email?: unknown;
  company?: unknown;
  currency?: unknown;
  budget?: unknown;
  services?: unknown;
  message?: unknown;
  website?: unknown;
}

const MAX_BODY_BYTES = 16_384;
const TELEGRAM_MAX_TEXT = 4096;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 5;
const RATE_MAX_KEYS = 1000;

const ALLOWED_CURRENCIES = new Set(["USD", "LKR", "EUR", "GBP"]);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const BUDGET_PATTERN = /^\d+(?:\.\d{1,2})?$/;

const rateBuckets = new Map<string, number[]>();

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function readField(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

function getAllowedOrigins(): Set<string> {
  const allowed = new Set<string>();
  try {
    const parsed = new URL(site.url);
    allowed.add(parsed.origin);
    if (parsed.hostname.startsWith("www.")) {
      allowed.add(`${parsed.protocol}//${parsed.hostname.slice(4)}`);
    } else {
      allowed.add(`${parsed.protocol}//www.${parsed.hostname}`);
    }
  } catch {
    /* Ignore invalid site URL. */
  }
  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    allowed.add(
      vercelUrl.startsWith("http") ? vercelUrl : `https://${vercelUrl}`,
    );
  }
  return allowed;
}

function isOriginAllowed(request: Request): boolean {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    return false;
  }

  const origin = request.headers.get("origin");
  if (!origin) return true;

  if (process.env.NODE_ENV !== "production") {
    if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
      return true;
    }
  }

  const host = request.headers.get("host");
  if (host && (origin === `https://${host}` || origin === `http://${host}`)) {
    return true;
  }

  return getAllowedOrigins().has(origin);
}

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;

  if (rateBuckets.size >= RATE_MAX_KEYS) {
    for (const [key, timestamps] of rateBuckets) {
      const recent = timestamps.filter((t) => t > cutoff);
      if (recent.length === 0) rateBuckets.delete(key);
      else rateBuckets.set(key, recent);
    }
  }

  const existing = (rateBuckets.get(ip) ?? []).filter((t) => t > cutoff);
  if (existing.length >= RATE_MAX_REQUESTS) {
    const oldest = existing[0] ?? now;
    const retryAfterSec = Math.max(
      1,
      Math.ceil((oldest + RATE_WINDOW_MS - now) / 1000),
    );
    rateBuckets.set(ip, existing);
    return { allowed: false, retryAfterSec };
  }

  existing.push(now);
  rateBuckets.set(ip, existing);
  return { allowed: true, retryAfterSec: 0 };
}

function truncateEscapedMessage(rawMessage: string, maxEscapedLength: number): string {
  let escaped = escapeHtml(rawMessage);
  if (escaped.length <= maxEscapedLength) return escaped;

  const ellipsis = "…";
  const target = Math.max(0, maxEscapedLength - ellipsis.length);
  escaped = escaped.slice(0, target).replace(/&[a-zA-Z0-9#]*$/, "");
  return `${escaped}${ellipsis}`;
}

export async function POST(request: Request) {
  if (!isOriginAllowed(request)) {
    return NextResponse.json(
      { ok: false, error: "Forbidden origin." },
      { status: 403 },
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return NextResponse.json(
      { ok: false, error: "Payload too large." },
      { status: 413 },
    );
  }

  const clientIp = getClientIp(request);
  const rate = checkRateLimit(clientIp);
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many requests. Please try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSec) },
      },
    );
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  const rawThreadId = process.env.TELEGRAM_THREAD_ID?.trim();

  if (!botToken || !chatId) {
    return NextResponse.json(
      { ok: false, error: "Telegram notifications are not configured." },
      { status: 503 },
    );
  }

  let body: InquiryPayload;
  try {
    const rawText = await request.text();
    if (rawText.length > MAX_BODY_BYTES) {
      return NextResponse.json(
        { ok: false, error: "Payload too large." },
        { status: 413 },
      );
    }
    body = JSON.parse(rawText) as InquiryPayload;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new Error("Expected JSON object");
    }
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload." },
      { status: 400 },
    );
  }

  // Honeypot trap: silently accept bot submissions without notifying Telegram.
  if (readField(body.website, 100)) {
    return NextResponse.json({ ok: true });
  }

  const name = readField(body.name, 100);
  const email = readField(body.email, 200);
  const message = readField(body.message, 3000);
  const company = readField(body.company, 160);
  const rawBudget = readField(body.budget, 32);
  const budget = rawBudget && BUDGET_PATTERN.test(rawBudget) ? rawBudget : "";
  const rawCurrency = readField(body.currency, 12).toUpperCase();
  const currency = ALLOWED_CURRENCIES.has(rawCurrency) ? rawCurrency : "USD";
  const services = Array.isArray(body.services)
    ? body.services
        .slice(0, 10)
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim().slice(0, 60))
        .filter(Boolean)
        .join(", ")
        .slice(0, 300)
    : readField(body.services, 300);

  if (!name || !email || !message || !EMAIL_PATTERN.test(email)) {
    return NextResponse.json(
      { ok: false, error: "Name, valid email, and message are required." },
      { status: 400 },
    );
  }

  const budgetDisplay = budget ? `${currency} ${budget}` : "Not specified";

  const headerLines = [
    "<b>New Project Inquiry - Axonrift 🛸</b>",
    "",
    `<b>Name:</b> ${escapeHtml(name)}`,
    `<b>Email:</b> ${escapeHtml(email)}`,
    `<b>Company:</b> ${escapeHtml(company || "Not specified")}`,
    `<b>Services:</b> ${escapeHtml(services || "Not specified")}`,
    `<b>Budget:</b> ${escapeHtml(budgetDisplay)}`,
    "",
    "<b>Message:</b>",
  ];
  const header = headerLines.join("\n");
  const safeMessage = truncateEscapedMessage(
    message,
    TELEGRAM_MAX_TEXT - header.length - 1,
  );

  const telegramBody: Record<string, unknown> = {
    chat_id: chatId,
    text: `${header}\n${safeMessage}`,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
  };

  if (rawThreadId && /^\d+$/.test(rawThreadId)) {
    telegramBody.message_thread_id = Number(rawThreadId);
  }

  try {
    const telegramResponse = await fetch(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(telegramBody),
        signal: AbortSignal.timeout(10000),
      },
    );

    if (!telegramResponse.ok) {
      return NextResponse.json(
        { ok: false, error: "Telegram API rejected the message." },
        { status: 502 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Failed to reach Telegram API." },
      { status: 502 },
    );
  }
}
