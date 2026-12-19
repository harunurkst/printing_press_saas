import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";

import type { Channel } from "../types";

/** Online / offline; nothing when it wasn't chosen. Outlined: it describes, it isn't a status. */
export default function ChannelBadge({ channel }: { channel: Channel | "" }) {
  const t = useTranslations("invoicing.channel");
  if (!channel) return null;
  return (
    <Badge variant="outline" className={channel === "online" ? "border-info text-info" : undefined}>
      {t(channel)}
    </Badge>
  );
}
