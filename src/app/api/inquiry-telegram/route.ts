import { NextResponse } from "next/server";

interface InquiryPayload {
  name?: unknown;
  email?: unknown;
  company?: unknown;
  currency?: unknown;
  budget?: unknown;
  services?: unknown;
  message?: unknown;
}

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

export async function POST(request: Request) {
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
    body = (await request.json()) as InquiryPayload;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload." },
      { status: 400 },
    );
  }

  const name = readField(body.name, 100);
  const email = readField(body.email, 200);
  const message = readField(body.message, 3000);
  const company = readField(body.company, 160);
  const budget = readField(body.budget, 60);
  const currency = readField(body.currency, 12) || "USD";
  const services = Array.isArray(body.services)
    ? body.services
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean)
      .join(", ")
      .slice(0, 300)
    : readField(body.services, 300);

  if (!name || !email || !message || !email.includes("@")) {
    return NextResponse.json(
      { ok: false, error: "Name, valid email, and message are required." },
      { status: 400 },
    );
  }

  const budgetDisplay = budget ? `${currency} ${budget}` : "Not specified";

  const lines = [
    "<b>New Project Inquiry - Axonrift 🛸</b>",
    "",
    `<b>Name:</b> ${escapeHtml(name)}`,
    `<b>Email:</b> ${escapeHtml(email)}`,
    `<b>Company:</b> ${escapeHtml(company || "Not specified")}`,
    `<b>Services:</b> ${escapeHtml(services || "Not specified")}`,
    `<b>Budget:</b> ${escapeHtml(budgetDisplay)}`,
    "",
    "<b>Message:</b>",
    escapeHtml(message),
  ];

  const telegramBody: Record<string, unknown> = {
    chat_id: chatId,
    text: lines.join("\n"),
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
