import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ContactForm from "@/components/ContactForm";

const WIDGET_ID = "widget-id";
const fetchMock = vi.fn<typeof fetch>();
const resetMock = vi.fn();

vi.mock("next/script", async () => {
  const { useEffect } = await import("react");
  return {
    default: function MockScript({ onReady }: { onReady?: () => void }) {
      useEffect(() => onReady?.());
      return null;
    },
  };
});

function stubTurnstile(token: string) {
  window.turnstile = {
    render: (container) => {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = "cf-turnstile-response";
      input.value = token;
      container.append(input);
      return WIDGET_ID;
    },
    reset: resetMock,
  };
}

function fillAndSubmit() {
  fireEvent.change(screen.getByLabelText(/お名前/), {
    target: { value: " あんぱん " },
  });
  fireEvent.change(screen.getByLabelText(/メールアドレス/), {
    target: { value: "test@example.com" },
  });
  fireEvent.change(screen.getByLabelText(/お問い合わせ内容/), {
    target: { value: "はじめまして" },
  });
  fireEvent.click(screen.getByRole("button", { name: "送信する" }));
}

beforeEach(() => {
  fetchMock.mockReset();
  resetMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  stubTurnstile("token");
});

afterEach(() => {
  cleanup();
  delete window.turnstile;
});

describe("ContactForm", () => {
  it("contact-worker の API 仕様どおりに送信し、完了メッセージに切り替わる", async () => {
    fetchMock.mockResolvedValue(new Response('{"ok":true}', { status: 200 }));
    render(<ContactForm />);
    fillAndSubmit();

    expect((await screen.findByRole("status")).textContent).toContain(
      "お問い合わせを送信しました。",
    );
    expect(screen.queryByRole("button")).toBeNull();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.calm-corner.com");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toEqual({ "Content-Type": "application/json" });
    expect(JSON.parse(init?.body as string)).toEqual({
      name: "あんぱん",
      email: "test@example.com",
      subject: "",
      message: "はじめまして",
      turnstileToken: "token",
    });
  });

  it.each([
    [
      "API がエラーを返す",
      () => Promise.resolve(new Response("{}", { status: 500 })),
    ],
    ["通信に失敗する", () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("%sと、入力を残して Turnstile をリセットする", async (_, respond) => {
    fetchMock.mockImplementation(respond);
    render(<ContactForm />);
    fillAndSubmit();

    expect((await screen.findByRole("alert")).textContent).toContain(
      "送信できませんでした。",
    );
    expect(resetMock).toHaveBeenCalledWith(WIDGET_ID);
    expect(
      screen.getByLabelText<HTMLTextAreaElement>(/お問い合わせ内容/).value,
    ).toBe("はじめまして");
  });

  it("Turnstile のトークンがなければ送信せず、認証の完了を促す", async () => {
    stubTurnstile("");
    render(<ContactForm />);
    fillAndSubmit();

    expect((await screen.findByRole("alert")).textContent).toContain(
      "認証が完了していません。",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("ハイドレーション前に送信されても、入力内容を URL に含めない", () => {
    const { container } = render(<ContactForm />);

    expect(container.querySelector("form")?.method).toBe("post");
  });
});
