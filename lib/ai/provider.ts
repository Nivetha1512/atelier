import { anthropic } from "@ai-sdk/anthropic";
import { openai } from "@ai-sdk/openai";

export type AiProviderName = "anthropic" | "openai";

export function getProviderName(): AiProviderName {
  return process.env.AI_PROVIDER === "openai" ? "openai" : "anthropic";
}

export function getLanguageModel() {
  if (getProviderName() === "openai") {
    return openai(process.env.OPENAI_MODEL ?? "gpt-4o");
  }
  return anthropic(process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-5");
}

export function missingKeyMessage(): string | null {
  if (getProviderName() === "openai") {
    return process.env.OPENAI_API_KEY
      ? null
      : "Missing OPENAI_API_KEY. Add it in .env.local (OpenAI API, not ChatGPT Plus).";
  }
  return process.env.ANTHROPIC_API_KEY
    ? null
    : "Missing ANTHROPIC_API_KEY. Add it in .env.local (Anthropic API at console.anthropic.com — not a Claude Pro chat subscription).";
}
