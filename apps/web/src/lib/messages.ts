import mn from "../../messages/mn.json";

/** Every text a visitor can see. Components never contain Mongolian text themselves. */
export const messages = mn;

/** Replaces `{name}` placeholders. Throws on a missing value instead of showing a raw placeholder. */
export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => {
    const value = values[key];
    if (value === undefined) throw new Error(`missing value for {${key}}`);
    return String(value);
  });
}
