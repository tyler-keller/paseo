import type { Href } from "expo-router";
import type { ActiveWorkspaceSelection } from "@/stores/navigation-active-workspace-store";
import type { WorkspaceDescriptor } from "@/stores/session-store";
import { buildHostWorkspaceRoute } from "@/utils/host-routes";
import type { SidebarShortcutWorkspaceTarget } from "@/utils/sidebar-shortcuts";
import { buildWorkspaceArchiveRedirectRoute } from "@/utils/workspace-archive-navigation";

export interface RedirectIfArchivingActiveWorkspaceInput {
  serverId: string;
  workspaceId: string;
  activeWorkspaceSelection: ActiveWorkspaceSelection | null;
  /** Other workspaces archived in the same batch; never chosen as the next workspace. */
  alsoArchivingWorkspaceIds?: ReadonlySet<string>;
}

export interface RedirectIfArchivingActiveWorkspaceDeps {
  navigateToRoute: (route: Href) => void;
  readWorkspaces: (serverId: string) => Iterable<WorkspaceDescriptor>;
  /** The visible sidebar rows, top to bottom. */
  readSidebarTargets?: () => readonly SidebarShortcutWorkspaceTarget[];
}

/**
 * The sidebar row to land on after archiving `workspaceId`: the one below it, or the one above
 * when it was the last row. Null when the archived workspace is not a visible row (a collapsed
 * section, a filtered view) or nothing else is left.
 */
export function findWorkspaceAfterArchive(input: {
  serverId: string;
  workspaceId: string;
  targets: readonly SidebarShortcutWorkspaceTarget[];
  workspaces: Iterable<WorkspaceDescriptor>;
  alsoArchivingWorkspaceIds?: ReadonlySet<string>;
}): SidebarShortcutWorkspaceTarget | null {
  const index = input.targets.findIndex(
    (target) => target.serverId === input.serverId && target.workspaceId === input.workspaceId,
  );
  if (index < 0) {
    return null;
  }

  const live = new Set<string>();
  for (const workspace of input.workspaces) {
    if (workspace.archivingAt === null) {
      live.add(workspace.id);
    }
  }
  const isEligible = (target: SidebarShortcutWorkspaceTarget): boolean => {
    if (target.workspaceId === input.workspaceId && target.serverId === input.serverId) {
      return false;
    }
    if (input.alsoArchivingWorkspaceIds?.has(target.workspaceId)) {
      return false;
    }
    // Only the archived workspace's host is read; rows of other hosts are taken as listed.
    return target.serverId !== input.serverId || live.has(target.workspaceId);
  };

  for (let i = index + 1; i < input.targets.length; i += 1) {
    const target = input.targets[i];
    if (target && isEligible(target)) return target;
  }
  for (let i = index - 1; i >= 0; i -= 1) {
    const target = input.targets[i];
    if (target && isEligible(target)) return target;
  }
  return null;
}

export function redirectIfArchivingActiveWorkspace(
  input: RedirectIfArchivingActiveWorkspaceInput,
  deps: RedirectIfArchivingActiveWorkspaceDeps,
): boolean {
  if (
    input.activeWorkspaceSelection?.serverId !== input.serverId ||
    input.activeWorkspaceSelection.workspaceId !== input.workspaceId
  ) {
    return false;
  }

  const workspaces = Array.from(deps.readWorkspaces(input.serverId));
  const next = deps.readSidebarTargets
    ? findWorkspaceAfterArchive({
        serverId: input.serverId,
        workspaceId: input.workspaceId,
        targets: deps.readSidebarTargets(),
        workspaces,
        alsoArchivingWorkspaceIds: input.alsoArchivingWorkspaceIds,
      })
    : null;

  deps.navigateToRoute(
    next
      ? buildHostWorkspaceRoute(next.serverId, next.workspaceId)
      : buildWorkspaceArchiveRedirectRoute({
          serverId: input.serverId,
          archivedWorkspaceId: input.workspaceId,
          workspaces,
        }),
  );
  return true;
}
