"use client";

import { useState } from "react";
import type { Locale } from "@/lib/i18n";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { ArrowUpRight, Check } from "lucide-react";

export function ContactForm({ locale }: { locale: Locale }) {
  const [sent, setSent] = useState(false);
  const ar = locale === "ar";
  if (sent) return <div className="grid min-h-80 place-items-center border border-line"><div className="text-center"><Check className="mx-auto mb-4 size-10 text-signal" /><h2 className="text-3xl">{ar ? "وصلتنا رسالتك" : "Your note is with us"}</h2><p className="mt-3 text-muted">{ar ? "سنرد خلال يومي عمل." : "We’ll reply within two working days."}</p></div></div>;
  return <form className="space-y-6" onSubmit={(event) => { event.preventDefault(); setSent(true); }}>
    <div className="grid gap-6 md:grid-cols-2"><label><span className="sr-only">{ar ? "الاسم" : "Name"}</span><Input required placeholder={ar ? "اسمك" : "Your name"} /></label><label><span className="sr-only">Email</span><Input required type="email" placeholder={ar ? "البريد الإلكتروني" : "Email address"} /></label></div>
    <label className="block"><span className="sr-only">{ar ? "الشركة" : "Company"}</span><Input placeholder={ar ? "الشركة" : "Company / organization"} /></label>
    <fieldset><legend className="mb-4 text-sm text-muted">{ar ? "ما الذي تعمل عليه؟" : "What are you working on?"}</legend><div className="flex flex-wrap gap-2">{(ar ? ["علامة جديدة", "إعادة تصميم", "منتج رقمي", "حملة نمو"] : ["New brand", "Rebrand", "Digital product", "Growth campaign"]).map((value) => <label key={value} className="cursor-pointer"><input className="peer sr-only" name="project" type="checkbox" /><span className="inline-flex rounded-full border border-line px-4 py-2 text-sm peer-checked:border-signal peer-checked:bg-accent peer-checked:text-on-accent">{value}</span></label>)}</div></fieldset>
    <label className="block"><span className="sr-only">{ar ? "تفاصيل المشروع" : "Project details"}</span><Textarea required placeholder={ar ? "أخبرنا عن الطموح والتحدّي والتوقيت..." : "Tell us about the ambition, challenge, and timing..."} /></label>
    <Button type="submit" size="lg" variant="signal">{ar ? "أرسل الطلب" : "Send enquiry"}<ArrowUpRight className="size-4" /></Button>
  </form>;
}

