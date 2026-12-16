import { z } from "zod";

import { isoDateField } from "@/lib/validation";

/** "" (no date), today or later. The date already saved stays valid after its day has passed. */
export const nextDueDateField = (today: string, current: string) =>
  z
    .union([z.literal(""), isoDateField], { error: "validation.date" })
    .refine((v) => v === "" || v === current || v >= today, {
      error: "validation.notPast",
    });
