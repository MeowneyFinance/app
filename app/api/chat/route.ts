import { NextResponse } from "next/server";

// Chat do Meowney — roda no SERVIDOR, então a ANTHROPIC_API_KEY nunca vai pro cliente.
// Defina ANTHROPIC_API_KEY no .env.local para ativar.
export async function POST(req: Request) {
  const { message, context } = await req.json();

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json({
      text: "Miau! 😺 O chat de IA ainda não foi configurado. Defina a ANTHROPIC_API_KEY para eu ganhar voz!",
    });
  }

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 1000,
        system: `Você é o Meowney, gatinho mentor financeiro. Responda em PT-BR, amigável e conciso (máx 2 parágrafos). Use emojis de gato. Sem markdown com asteriscos.\n\n${context ?? ""}`,
        messages: [{ role: "user", content: message }],
      }),
    });
    const data = await res.json();
    const text =
      data?.content?.map((i: { text?: string }) => i.text || "").join("\n") ||
      "Miau! Tive um probleminha 😿";
    return NextResponse.json({ text });
  } catch {
    return NextResponse.json(
      { text: "Miau! 😿 Erro ao falar com a IA. Tenta de novo!" },
      { status: 200 }
    );
  }
}
