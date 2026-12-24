import { Resend } from "resend";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const resend = new Resend(process.env.RESEND_API_KEY);
  // Ce que tape un inconnu : des textes, courts, et jamais lus comme du HTML dans le mail (24/12/2026).
  const corps = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const texte = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const html = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const prenom = texte(corps?.prenom, 60).replace(/[\r\n]+/g, " ");
  const email = texte(corps?.email, 200), sport = texte(corps?.sport, 200), message = texte(corps?.message, 3000);

  if (!prenom || !sport || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Champs manquants" }, { status: 400 });
  }

  const { error } = await resend.emails.send({
    from: "C'est Ludique <onboarding@resend.dev>",
    to: "martinvitte@gmail.com",
    subject: `Nouvelle demande de ${prenom} — C'est Ludique`,
    html: `
      <h2>Nouvelle demande d'un athlète sans coach</h2>
      <p><strong>Prénom :</strong> ${html(prenom)}</p>
      <p><strong>Email :</strong> ${html(email)}</p>
      <p><strong>Sport(s) :</strong> ${html(sport)}</p>
      <p><strong>Message :</strong> ${message ? html(message).replace(/\n/g, "<br>") : "—"}</p>
    `,
  });

  if (error) {
    return NextResponse.json({ error: "Erreur envoi email" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
