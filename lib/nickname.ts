const bannedWords = [
  "fuck", "shit", "cunt", "nigger", "nigga", "faggot", "retard", "hitler", "nazi",
];

function folded(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("en")
    .replace(/[@4]/g, "a")
    .replace(/[3]/g, "e")
    .replace(/[1!|]/g, "i")
    .replace(/[0]/g, "o")
    .replace(/[5$]/g, "s")
    .replace(/[7+]/g, "t")
    .replace(/[^a-z]/g, "");
}

export function validateNickname(input: unknown): string {
  if (typeof input !== "string") throw new Error("Enter a nickname to play Daily.");
  const nickname = input.normalize("NFKC").trim().replace(/\s+/g, " ");
  const visibleLength = [...nickname].length;
  if (visibleLength < 2 || visibleLength > 20) {
    throw new Error("Nickname must be 2–20 characters.");
  }
  if (/[\p{Cc}\p{Cf}<>]/u.test(nickname)) {
    throw new Error("Nickname contains unsupported characters.");
  }
  const safe = folded(nickname);
  if (bannedWords.some((word) => safe.includes(word))) {
    throw new Error("Choose a different nickname.");
  }
  return nickname;
}
