"use server";

import * as z from "zod";
import { Resend } from "resend";

// create resend constructor to connect with my dev env
const resend = new Resend(process.env.RESEND_API_KEY);

// Auto-reply configuration
const AUTO_REPLY_ENABLED = true;
const START_DATE = new Date("2026-08-10T00:00:00Z"); // Today
const END_DATE = new Date("2026-08-23T23:59:59Z");   // August 23rd
const AUTO_REPLY_MESSAGE = `Olá,<br><br>Obrigado por entrar em contacto. De momento não consigo responder pois estou de férias até dia 23 de agosto.<br>Logo que possível entrarei em contacto.<br><br>Cumprimentos,<br>Pedro Martins`;

const ContactFormSchema = z.object({
  firstName: z.string().min(1, { message: "Por favor, insira o seu nome." }),
  email: z
    .string().min(1, { message: "O email é obrigatório." })
    .email({ message: "Por favor, insira um email válido." }),
  message: z.string().min(10, { message: "A mensagem deve ter pelo menos 10 caracteres." }),
});

export type State = {
  errors?: {
    firstName?: string[];
    email?: string[];
    message?: string[];
  };
  message?: string | null;
  success?: boolean;
  inputs?: {
    firstName?: string | null;
    email?: string | null;
    message?: string | null;
  };
};

export async function sendEmail(preState: State, formData: FormData): Promise<State> {
  const validateFields = ContactFormSchema.safeParse({
    firstName: formData.get("name"),
    email: formData.get("email"),
    message: formData.get("message"),
  });

  // if a validation error happens return the field property error object
  if (!validateFields.success) {
    return {
      errors: validateFields.error.flatten().fieldErrors,
      message: "Existe campos por preencher.",
      success: false,
      inputs: {
        firstName: formData.get("name")?.toString(),
        email: formData.get("email")?.toString(),
        message: formData.get("message")?.toString(),
      }
    };
  }

  // destructure the data to send the email
  const { firstName, email, message } = validateFields.data;

  const inputs = { firstName, email, message };
  const token = formData.get("cf-turnstile-response");
  const secret = process.env.TURNSTILE_SECRET_KEY;
  const allowedHosts = (process.env.TURNSTILE_ALLOWED_HOSTNAMES || "pedroamartins.pt,www.pedroamartins.pt")
    .split(",").map((host) => host.trim()).filter(Boolean);
  const verificationFailure = {
    success: false,
    message: "Não foi possível verificar a segurança. Tente novamente.",
    inputs,
  };
  if (!secret || typeof token !== "string" || !token || token.length > 2048) {
    console.warn("[contact-verification]", { reason: !secret ? "missing-secret" : "invalid-token-input" });
    return verificationFailure;
  }
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret, response: token }),
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });
    if (!response.ok) {
      console.warn("[contact-verification]", { reason: "provider-http-error", status: response.status });
      return verificationFailure;
    }
    const result = await response.json();
    if (!result || result.success !== true || result.action !== "contact" || !allowedHosts.includes(result.hostname)) {
      console.warn("[contact-verification]", { reason: !result || result.success !== true ? "token-rejected" : "context-mismatch" });
      return verificationFailure;
    }
  } catch {
    console.warn("[contact-verification]", { reason: "provider-request-failed" });
    return verificationFailure;
  }

  try {
    // 1. Send main notification email to you
    const delivery = await resend.emails.send({
      from: `${firstName} via Pedro A. Martins Website <contacto@pedroamartins.pt>`,
      to: "pedroandre_martins@hotmail.com",
      replyTo: email,
      subject: `Pedido de Orçamento: ${firstName}`,
      html: `
                <p style="font-size: 16px;"><strong>Nome:</strong> ${firstName}</p>
                <p style="font-size: 16px;">${message}</p>
            `,
    });

    if (delivery.error) return { success: false, message: "Erro ao enviar o email. Tente novamente.", inputs };

    // 2. Check date range and send auto-reply to user
    const now = new Date();
    const isWithinRange = now >= START_DATE && now <= END_DATE;

    if (AUTO_REPLY_ENABLED && isWithinRange) {
      await resend.emails.send({
        from: "Pedro A. Martins <contacto@pedroamartins.pt>",
        to: email,
        subject: "Resposta Automática: Período de férias",
        html: `<p style="font-size: 16px; line-height: 1.5;">${AUTO_REPLY_MESSAGE}</p>`,
      });
    }

    return { success: true, message: "Email enviado com sucesso!" };
  } catch {
    return { success: false, message: "Erro ao enviar o email.", inputs };
  }
}