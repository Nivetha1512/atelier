import { streamText } from "ai";
import {
  expandFlowPrompt,
  visionMessages,
  type MixNotesRequest,
} from "@/lib/ai/prompts";
import { getLanguageModel, missingKeyMessage } from "@/lib/ai/provider";

export const maxDuration = 60;

export async function POST(req: Request) {
  const missing = missingKeyMessage();
  if (missing) {
    return Response.json({ error: missing }, { status: 503 });
  }

  let body: MixNotesRequest;
  try {
    body = (await req.json()) as MixNotesRequest;
    if (!body?.recipes?.length || !body?.regions?.length) {
      throw new Error("Regions and recipes are required.");
    }
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Invalid body" },
      { status: 400 },
    );
  }

  const result = streamText({
    model: getLanguageModel(),
    messages: visionMessages(expandFlowPrompt(body), body.imageDataUrl),
  });

  return result.toTextStreamResponse();
}
