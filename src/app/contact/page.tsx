import type { Metadata } from "next";
import ContactForm from "@/components/ContactForm";

export const metadata: Metadata = {
  title: "お問い合わせ",
  description: "あんぱん模型ノートへのお問い合わせはこちらから。",
  openGraph: {
    title: "お問い合わせ",
    description: "あんぱん模型ノートへのお問い合わせはこちらから。",
  },
};

export default function ContactPage() {
  return (
    <article className="mx-auto max-w-3xl py-12">
      <div className="mb-16">
        <h1 className="mb-6 text-3xl font-bold tracking-tight text-stone-800 sm:text-4xl">
          お問い合わせ
        </h1>
        <p className="max-w-2xl text-stone-500">
          ご質問・ご感想は下記フォームからお気軽にどうぞ。
        </p>
      </div>

      <ContactForm />

      <p className="mt-16 max-w-xl text-sm leading-relaxed text-stone-400">
        いただいた個人情報は、ご連絡・対応の目的にのみ使用し、第三者への提供は行いません。
      </p>
    </article>
  );
}
