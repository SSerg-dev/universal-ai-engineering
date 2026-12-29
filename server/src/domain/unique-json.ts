// JSON.parse validates the grammar but silently keeps the last value of duplicate keys.
// Check complete string tokens and compare decoded property names within each object.
export function parseUniqueKeyJson(text: string): unknown {
  const parsed: unknown = JSON.parse(text);
  const scopes: (Set<string> | undefined)[] = [];
  for (const token of text.matchAll(/("(?:[^"\\]|\\[\s\S])*")([ \t\r\n]*:)?|[{}\[\]]/gu)) {
    switch (token[0]) {
      case "{": scopes.push(new Set<string>()); break;
      case "[": scopes.push(undefined); break;
      case "}":
      case "]": scopes.pop(); break;
      default: {
        if (token[1] === undefined || token[2] === undefined) break;
        const keys = scopes.at(-1);
        if (!keys) throw new SyntaxError("Invalid JSON object key.");
        const key = JSON.parse(token[1]) as string;
        if (keys.has(key)) throw new SyntaxError("Duplicate JSON object key.");
        keys.add(key);
      }
    }
  }
  return parsed;
}
