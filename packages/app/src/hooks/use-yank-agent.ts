import * as Clipboard from "expo-clipboard";
import { useTranslation } from "react-i18next";
import type { ToastApi } from "@/components/toast-host";
import { loadOlderAgentHistory } from "@/hooks/use-load-older-agent-history";
import { useStableEvent } from "@/hooks/use-stable-event";
import { getHostRuntimeStore } from "@/runtime/host-runtime";
import {
  selectAgentAssistantTranscript,
  selectAgentTimelineState,
  useSessionStore,
} from "@/stores/session-store";

/** Older pages fetched before giving up on reaching the start of the history. */
const MAX_OLDER_PAGES = 200;

function setOlderFetchInFlight(serverId: string, agentId: string, value: boolean): void {
  useSessionStore.getState().setAgentTimelineOlderFetchInFlight(serverId, (prev) => {
    if (prev.get(agentId) === value) return prev;
    const next = new Map(prev);
    next.set(agentId, value);
    return next;
  });
}

/** Pulls every older page of the agent's timeline into the store; false if a fetch failed. */
async function loadWholeHistory(serverId: string, agentId: string): Promise<boolean> {
  for (let page = 0; page < MAX_OLDER_PAGES; page += 1) {
    const session = useSessionStore.getState().sessions[serverId];
    const timeline = selectAgentTimelineState(session, agentId);
    if (timeline.status !== "synced" || timeline.older !== "available") return true;
    const loaded = await loadOlderAgentHistory(agentId, {
      client: session?.client
        ? {
            fetchAgentTimeline: (timelineAgentId, request) =>
              getHostRuntimeStore().fetchAgentTimeline(serverId, timelineAgentId, request),
          }
        : null,
      cursor: timeline.range ?? undefined,
      hasOlder: true,
      isLoadingOlder: session?.agentTimelineOlderFetchInFlight.get(agentId) === true,
      setInFlight: (value) => setOlderFetchInFlight(serverId, agentId, value),
    });
    if (!loaded) return false;
  }
  return false;
}

/** Copies an agent's id, or everything the agent wrote, to the clipboard. */
export function useYankAgent({ serverId, toast }: { serverId: string; toast: ToastApi }) {
  const { t } = useTranslation();

  const yankAgentId = useStableEvent(async (agentId: string): Promise<void> => {
    try {
      await Clipboard.setStringAsync(agentId);
      toast.copied(t("workspace.tabs.toasts.agentIdCopiedLabel"));
    } catch {
      toast.error(t("workspace.tabs.toasts.copyFailed"));
    }
  });

  const yankTranscript = useStableEvent(async (agentId: string): Promise<void> => {
    const complete = await loadWholeHistory(serverId, agentId);
    const transcript = selectAgentAssistantTranscript(
      useSessionStore.getState().sessions[serverId],
      agentId,
    );
    if (!transcript) {
      toast.error(t("settings.shortcuts.toasts.nothingToYank"));
      return;
    }
    try {
      await Clipboard.setStringAsync(transcript);
      toast.copied(
        complete
          ? t("settings.shortcuts.toasts.transcriptLabel")
          : t("settings.shortcuts.toasts.partialTranscriptLabel"),
      );
    } catch {
      toast.error(t("workspace.tabs.toasts.copyFailed"));
    }
  });

  return { yankAgentId, yankTranscript };
}
