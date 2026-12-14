import { z } from "zod";

// Messages are translation keys (namespace "auth"); the form translates them.
export const loginSchema = z.object({
  username: z.string().trim().min(1, { error: "validation.usernameRequired" }),
  password: z.string().min(1, { error: "validation.passwordRequired" }),
});

export type LoginInput = z.infer<typeof loginSchema>;
