import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { config } from "./config";
import { transcriptToText } from "./transcription";
import type { CallSummary, Transcript } from "./types";

const CallSummarySchema = z.object({
  summary: z.string().describe("A concise 1-3 paragraph summary of the call."),
  customer_name: z.string().nullable().describe("The prospect's name, if mentioned."),
  company: z.string().nullable().describe("The prospect's company, if mentioned."),
  contact_details: z.string().nullable().describe("Any phone, email or address mentioned."),
  key_points: z.array(z.string()),
  customer_needs: z.array(z.string()),
  objections_or_concerns: z.array(z.string()),
  budget: z.string().nullable(),
  timeline: z.string().nullable(),
  decision_maker: z.string().nullable(),
  action_items: z.array(
    z.object({
      action: z.string(),
      owner: z.string().describe('Who should do it, e.g. "Sales rep", "Customer", or a name.'),
      due: z.string().nullable().describe("Due date or timeframe if one was mentioned."),
    }),
  ),
  suggested_qualification: z.enum(["qualified", "disqualified", "needs_more_info"]),
  suggested_qualification_rationale: z.string(),
});

const SYSTEM = `You review recorded sales calls for a sales team and write call notes for the rep and their manager.

From the transcript, produce:
- A concise summary of what was discussed.
- The prospect's details, needs, objections, budget, timeline and who makes the decision. Use null when the call doesn't say; never guess.
- Proposed action points: concrete next steps, each with an owner and a due date or timeframe when one was stated. Include follow-ups the rep committed to and sensible next steps the call implies.
- A suggested qualification (qualified, disqualified, or needs_more_info) with a one or two sentence rationale based on need, budget, authority and timeline. The rep makes the final call; this is advice.

Speaker numbers come from automatic speaker separation and may be imperfect; work out who is the rep and who is the prospect from context. The transcript is machine-generated and may contain errors. Write in plain New Zealand English.`;

let client: Anthropic | undefined;

export async function summarize(transcript: Transcript): Promise<CallSummary> {
  if (transcript.segments.length === 0) {
    throw new Error("The transcript is empty, so there is nothing to summarise.");
  }
  client ??= new Anthropic();

  const response = await client.beta.messages.parse({
    model: config.claudeModel,
    max_tokens: 16000,
    output_config: { effort: "medium", format: betaZodOutputFormat(CallSummarySchema) },
    // If the model declines for policy reasons, let the API retry on its default fallback model.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: `<transcript>\n${transcriptToText(transcript)}\n</transcript>`,
      },
    ],
  });

  if (response.stop_reason === "refusal") {
    throw new Error("Claude declined to summarise this call.");
  }
  if (response.stop_reason === "max_tokens") {
    throw new Error("The summary was cut off before it finished.");
  }
  if (!response.parsed_output) {
    throw new Error("Claude's response could not be read as a summary.");
  }
  return response.parsed_output;
}

/** Dev-only stand-in used when MOCK_AI=true. */
export async function mockSummarize(): Promise<CallSummary> {
  await new Promise((r) => setTimeout(r, 1500));
  return {
    summary:
      "The prospect is planning a 1,200 m² warehouse in Hamilton and wants to break ground in about two months. They have a budget of roughly $800k and will decide together with their CFO. The rep agreed to send a preliminary quote by Friday and book a site visit.",
    customer_name: "Alex Turner",
    company: "Waikato Logistics",
    contact_details: null,
    key_points: ["1,200 m² warehouse in Hamilton", "Wants to start in ~2 months", "Budget ~$800k"],
    customer_needs: ["Warehouse building with a fast start date"],
    objections_or_concerns: [],
    budget: "About $800,000",
    timeline: "Break ground in about two months",
    decision_maker: "The prospect together with their CFO, Priya",
    action_items: [
      { action: "Send preliminary quote, copying Priya", owner: "Sales rep", due: "Friday" },
      { action: "Book a site visit", owner: "Sales rep", due: "Next week" },
    ],
    suggested_qualification: "qualified",
    suggested_qualification_rationale:
      "Clear need, confirmed budget, decision makers identified and a near-term timeline.",
  };
}
