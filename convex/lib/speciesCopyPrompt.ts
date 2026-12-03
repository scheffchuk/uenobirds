import {
  resolveHabitat,
  type SpeciesHabitat,
  type ZooGarden,
} from "./habitat";

export type SpeciesCopyPromptInput = {
  sciName: string;
  comNameEn: string;
  comNameJa: string;
  comNameZhTw: string;
  habitat?: SpeciesHabitat;
  zooGarden?: ZooGarden;
  zooAreaEn?: string;
  zooAreaJa?: string;
  zooAreaZhTw?: string;
};

function formatZooContextLines(input: SpeciesCopyPromptInput): string {
  const lines: string[] = [];
  if (input.zooGarden === "east") {
    lines.push("- Garden: East Garden (東園 / 東園)");
  } else if (input.zooGarden === "west") {
    lines.push("- Garden: West Garden (西園 / 西園)");
  }
  if (input.zooAreaEn) lines.push(`- Exhibit area (EN): ${input.zooAreaEn}`);
  if (input.zooAreaJa) lines.push(`- Exhibit area (JA): ${input.zooAreaJa}`);
  if (input.zooAreaZhTw) {
    lines.push(`- Exhibit area (ZH-TW): ${input.zooAreaZhTw}`);
  }
  return lines.length > 0 ? `\nUeno Zoo exhibit context:\n${lines.join("\n")}\n` : "";
}

/** Build trilingual field-guide copy prompt branching on wild vs. Ueno Zoo habitat. */
export function buildSpeciesCopyPrompt(input: SpeciesCopyPromptInput): string {
  if (resolveHabitat(input.habitat) === "zoo") {
    const zooContext = formatZooContextLines(input);
    return `You write warm, approachable field-guide copy for birds exhibited year-round at Ueno Zoo (inside Ueno Park, Tokyo), written for everyday zoo visitors as well as birders.

Species:
- Scientific: ${input.sciName}
- English: ${input.comNameEn}
- Japanese: ${input.comNameJa}
- Traditional Chinese (Taiwan): ${input.comNameZhTw}
${zooContext}
Return:
- descriptionEn / descriptionJa / descriptionZhTw: 2–3 natural, vivid sentences each describing what makes this bird easy to recognize (plumage, silhouette, posture, or behavior) and what visitors enjoy noticing when seeing it at Ueno Zoo. Use plain, everyday words (avoid dense ornithological jargon like "supercilium" or "undertail coverts"). Vary sentence openings and avoid textbook templates.
- spottingTipsEn / spottingTipsJa / spottingTipsZhTw: 1–3 practical, friendly sentences on where and how to see it inside Ueno Zoo (referencing the garden and exhibit area above if provided, noting zoo admission is required, and mentioning natural viewing tips like resting spots, perches, or behavior). Do not claim this bird is wild in Ueno Park or around Shinobazu Pond. No GPS coordinates.

Language rules:
- Write each field purely in its target language with zero mixed-language words or foreign scripts.
- Japanese: consistent polite です・ます tone (never imperative 探せ/観察せよ). Always call the zoo 上野動物園 (and East/West Garden 東園 / 西園 when referenced).
- Traditional Chinese (Taiwan): natural Taiwanese Mandarin (use 牠/牠們 for birds, Traditional characters only, Taiwan common bird names). Always call the zoo 上野動物園 (and East/West Garden 東園 / 西園 when referenced).
- Double-check plumage and natural history details so they are ornithologically accurate.`;
  }

  return `You write warm, approachable field-guide copy for wild birds seen at Ueno Park and Shinobazu Pond in Tokyo, written for everyday park visitors as well as birders.

Species:
- Scientific: ${input.sciName}
- English: ${input.comNameEn}
- Japanese: ${input.comNameJa}
- Traditional Chinese (Taiwan): ${input.comNameZhTw}

Return:
- descriptionEn / descriptionJa / descriptionZhTw: 2–3 natural, vivid sentences each describing what makes this bird easy to recognize and what it does in Ueno Park / Shinobazu Pond. Use plain, everyday words (avoid dense ornithological jargon like "supercilium" or "undertail coverts"). Vary sentence openings and avoid textbook templates.
- spottingTipsEn / spottingTipsJa / spottingTipsZhTw: 1–3 practical, friendly sentences on where and when to look around Ueno Park and Shinobazu Pond (lotus pond, boat pond, shoreline paths, tree canopies, seasons, calls, or behavior). Remember Shinobazu Pond is a landlocked freshwater pond (no tides, no fishing). No GPS coordinates.

Language rules:
- Write each field purely in its target language with zero mixed-language words or foreign scripts.
- Japanese: consistent polite です・ます tone (never imperative 探せ/観察せよ). Always call the park 上野公園 and the pond 不忍池.
- Traditional Chinese (Taiwan): natural Taiwanese Mandarin (use 牠/牠們 for birds, Traditional characters only, Taiwan common bird names). Always call the park 上野公園 and the pond 不忍池.
- Double-check plumage and seasonal details so they are ornithologically accurate.`;
}
