import { streamText } from "ai";
import {
  mixNotesPrompt,
  visionMessages,
  type MixNotesRequest,
} from "@/lib/ai/prompts";
import { getLanguageModel, missingKeyMessage } from "@/lib/ai/provider";

export const maxDuration = 60;

function parseBody(body: MixNotesRequest) {
  if (!body?.recipes?.length) {
    throw new Error("Recipes are required.");
  }
  return body;
}

export async function POST(req: Request) {
  const missing = missingKeyMessage();
  if (missing) {
    return Response.json({ error: missing }, { status: 503 });
  }

  let body: MixNotesRequest;
  try {
    body = parseBody((await req.json()) as MixNotesRequest);
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Invalid body" },
      { status: 400 },
    );
  }

  const result = streamText({
    model: getLanguageModel(),
    messages: visionMessages(mixNotesPrompt(body), body.imageDataUrl),
  });

  return result.toTextStreamResponse();
}
