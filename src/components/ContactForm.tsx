"use client";

import { useRef, useState, type SubmitEvent } from "react";
import Script from "next/script";

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: { sitekey: string }) => string;
      reset: (widgetId: string) => void;
    };
  }
}

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
const CONTACT_API_URL =
  process.env.NEXT_PUBLIC_CONTACT_API_URL ?? "https://api.calm-corner.com";

type SubmitState = "idle" | "submitting" | "success" | "unverified" | "error";

const fieldClassName =
  "border-b border-ink-muted bg-transparent py-2.5 text-base text-ink transition-colors focus:border-accent";

function Field({
  label,
  name,
  type = "text",
  required = false,
  textarea = false,
  maxLength,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  textarea?: boolean;
  maxLength: number;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-xs font-medium tracking-widest text-ink-muted">
        {label}
        {required && " *"}
      </span>
      {textarea ? (
        <textarea
          name={name}
          required={required}
          maxLength={maxLength}
          rows={5}
          className={fieldClassName}
        />
      ) : (
        <input
          type={type}
          name={name}
          required={required}
          maxLength={maxLength}
          className={fieldClassName}
        />
      )}
    </label>
  );
}

export default function ContactForm() {
  const [state, setState] = useState<SubmitState>("idle");
  const turnstileContainerRef = useRef<HTMLDivElement>(null);
  const turnstileWidgetIdRef = useRef<string | null>(null);

  const renderTurnstileWidget = () => {
    if (
      !window.turnstile ||
      !turnstileContainerRef.current ||
      turnstileWidgetIdRef.current !== null
    ) {
      return;
    }
    turnstileWidgetIdRef.current = window.turnstile.render(
      turnstileContainerRef.current,
      { sitekey: TURNSTILE_SITE_KEY },
    );
  };

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setState("submitting");

    const formData = new FormData(event.currentTarget);
    const getField = (field: string): string => {
      const value = formData.get(field);
      return typeof value === "string" ? value : "";
    };

    const turnstileToken = getField("cf-turnstile-response");
    if (!turnstileToken) {
      setState("unverified");
      return;
    }

    try {
      const response = await fetch(CONTACT_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: getField("name").trim(),
          email: getField("email").trim(),
          subject: getField("subject").trim(),
          message: getField("message"),
          turnstileToken,
        }),
      });

      if (!response.ok) {
        throw new Error(`contact api responded ${response.status}`);
      }

      setState("success");
    } catch {
      setState("error");
      // Turnstile のトークンは1回しか使えないため、再送信できるようにリセットする
      if (turnstileWidgetIdRef.current !== null) {
        window.turnstile?.reset(turnstileWidgetIdRef.current);
      }
    }
  };

  if (state === "success") {
    return (
      <p role="status" className="max-w-2xl text-lg leading-loose text-ink">
        お問い合わせを送信しました。
        <br />
        内容を確認のうえ返信いたします。
      </p>
    );
  }

  return (
    <form
      // ハイドレーション前に送信されても、入力内容が URL に残らないようにする
      method="post"
      onSubmit={handleSubmit}
      className="flex max-w-2xl flex-col gap-10"
    >
      <Field label="お名前（ハンドルネーム可）" name="name" maxLength={100} />
      <Field
        label="メールアドレス"
        name="email"
        type="email"
        required
        maxLength={254}
      />
      <Field label="件名" name="subject" maxLength={200} />
      <Field
        label="お問い合わせ内容"
        name="message"
        textarea
        required
        maxLength={5000}
      />

      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js"
        strategy="afterInteractive"
        onReady={renderTurnstileWidget}
      />
      <div ref={turnstileContainerRef} />

      {state === "unverified" && (
        <p role="alert" className="text-sm text-caution">
          認証が完了していません。
          <br />
          認証の完了を確認してから、もう一度送信してください。
        </p>
      )}

      {state === "error" && (
        <p role="alert" className="text-sm text-caution">
          送信できませんでした。
          <br />
          時間をおいて再度お試しください。
        </p>
      )}

      <button
        type="submit"
        disabled={state === "submitting"}
        className="cursor-pointer self-start border border-ink px-10 py-3.5 text-sm tracking-widest text-ink transition-colors hover:bg-ink hover:text-paper disabled:cursor-not-allowed disabled:opacity-40"
      >
        {state === "submitting" ? "送信しています..." : "送信する"}
      </button>
    </form>
  );
}
