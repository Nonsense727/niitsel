import questionnaireFile from "@/content/questionnaire.gen.json";
import type { Questionnaire } from "@/lib/api/gen/models";

/** The questions ship with the page, so it works while the API is down. */
export const questionnaire: Questionnaire = questionnaireFile;

const topicNames = new Map(questionnaire.topics.map((topic) => [topic.code, topic.name]));

export function topicName(code: string): string {
  return topicNames.get(code) ?? code;
}
