import * as z from "zod/mini";

const singleLine = z.string().check(z.trim(), z.maxLength(120, "Use at most 120 characters."),
  z.regex(/^[^\r\n]*$/, "Use a single line."));
const email = z.email("Enter a valid email address.").check(z.maxLength(254));
const fields = {
  subject: singleLine,
  message: z.string().check(z.trim(), z.minLength(1, "Enter a message."), z.maxLength(4000, "Use at most 4,000 characters.")),
  website: z.optional(z.literal("")),
};
export const draftSchema = z.strictObject({
  ...fields, name: singleLine, email: z.union([email, z.literal("")]),
});
export const contactSchema = z.strictObject({
  ...fields, name: singleLine.check(z.minLength(1, "Enter your name.")), email,
});
export type Message = z.infer<typeof contactSchema>;
export function messageText(data: Message) {
  return [data.subject, data.message, data.name, data.email].filter(Boolean).join("\n\n");
}
