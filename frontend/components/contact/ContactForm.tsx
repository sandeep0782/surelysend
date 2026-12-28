"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, Send } from "lucide-react";

export default function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("General Inquiry");
  const [message, setMessage] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const body = [
      `Name: ${name}`,
      `Email: ${email}`,
      `Subject: ${subject}`,
      "",
      message,
    ].join("\n");

    const mailto = `mailto:info@surelysend.com?subject=${encodeURIComponent(
      `[SurelySend] ${subject}`
    )}&body=${encodeURIComponent(body)}`;

    window.location.href = mailto;
  }

  const inputClass =
    "mt-2 w-full rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10";

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-name" className="text-sm font-semibold text-slate-800">
            Full Name <span className="text-emerald-600">*</span>
          </label>
          <input
            id="contact-name"
            name="name"
            required
            maxLength={120}
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your full name"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="contact-email" className="text-sm font-semibold text-slate-800">
            Email Address <span className="text-emerald-600">*</span>
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label htmlFor="contact-subject" className="text-sm font-semibold text-slate-800">
          How can we help?
        </label>
        <select
          id="contact-subject"
          name="subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className={inputClass}
        >
          <option>General Inquiry</option>
          <option>WhatsApp Marketing</option>
          <option>Email Marketing</option>
          <option>AI Voice Calling</option>
          <option>Instagram Integration (planned)</option>
          <option>Technical Support</option>
          <option>Tool Calculation or Output Error</option>
          <option>Content Correction or Accessibility</option>
          <option>Business Partnership</option>
          <option>Privacy Request</option>
          <option>Other</option>
        </select>
      </div>

      <div>
        <label htmlFor="contact-message" className="text-sm font-semibold text-slate-800">
          Your Message <span className="text-emerald-600">*</span>
        </label>
        <textarea
          id="contact-message"
          name="message"
          required
          minLength={10}
          maxLength={5000}
          rows={6}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Tell us a little about your question or requirement..."
          className={`${inputClass} resize-y`}
        />
      </div>

      <div className="flex flex-col gap-4 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-sm text-xs leading-5 text-slate-500">
          This form opens your email application. Your message is not
          sent until you confirm it there.
        </p>

        <button
          type="submit"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700"
        >
          <Send size={16} />
          Compose Email
          <ArrowRight size={15} />
        </button>
      </div>
    </form>
  );
}
