import type { Href } from "expo-router";
import { describe, expect, it } from "vitest";
import { buildWorkspaceArchiveRedirectRoute } from "@/utils/workspace-archive-navigation";
import type { WorkspaceDescriptor } from "@/stores/session-store";
import type { SidebarShortcutWorkspaceTarget } from "@/utils/sidebar-shortcuts";
import {
  findWorkspaceAfterArchive,
  redirectIfArchivingActiveWorkspace,
  type RedirectIfArchivingActiveWorkspaceDeps,
} from "@/utils/workspace-archive-redirect";

function workspace(
  input: Partial<WorkspaceDescriptor> & Pick<WorkspaceDescriptor, "id">,
): WorkspaceDescriptor {
  return {
    createdAt: null,
    lastUserMessageAt: null,
    id: input.id,
    projectId: input.projectId ?? "project-1",
    projectDisplayName: input.projectDisplayName ?? "Project",
    projectRootPath: input.projectRootPath ?? "/repo",
    workspaceDirectory: input.workspaceDirectory ?? input.projectRootPath ?? "/repo",
    projectKind: input.projectKind ?? "git",
    workspaceKind: input.workspaceKind ?? "worktree",
    name: input.name ?? input.id,
    status: input.status ?? "done",
    archivingAt: input.archivingAt ?? null,
    statusEnteredAt: null,
    diffStat: input.diffStat ?? null,
    scripts: input.scripts ?? [],
  };
}

describe("buildWorkspaceArchiveRedirectRoute", () => {
  it("redirects an archived worktree to the new workspace screen for the same project", () => {
    const workspaces = [
      workspace({ id: "/repo", workspaceKind: "checkout", name: "main" }),
      workspace({ id: "/repo/.paseo/worktrees/feature", name: "feature" }),
    ];

    expect(
      buildWorkspaceArchiveRedirectRoute({
        serverId: "server-1",
        archivedWorkspaceId: "/repo/.paseo/worktrees/feature",
        workspaces,
      }),
    ).toBe("/new?serverId=server-1&dir=%2Frepo&name=Project&projectId=project-1");
  });

  it("redirects to the new workspace route when no sibling workspace target exists", () => {
    const workspaces = [
      workspace({
        id: "/repo/.paseo/worktrees/feature",
        name: "feature",
        projectRootPath: "/repo",
      }),
    ];

    expect(
      buildWorkspaceArchiveRedirectRoute({
        serverId: "server-1",
        archivedWorkspaceId: "/repo/.paseo/worktrees/feature",
        workspaces,
      }),
    ).toBe("/new?serverId=server-1&dir=%2Frepo&name=Project&projectId=project-1");
  });

  it("redirects to the new workspace route instead of another workspace", () => {
    const workspaces = [
      workspace({
        id: "/notes",
        projectId: "notes",
        projectRootPath: "/notes",
        projectKind: "directory",
        workspaceKind: "checkout",
      }),
    ];

    expect(
      buildWorkspaceArchiveRedirectRoute({
        serverId: "server-1",
        archivedWorkspaceId: "/notes",
        workspaces,
      }),
    ).toBe("/new?serverId=server-1&dir=%2Fnotes&name=Project&projectId=notes");
  });
});

function createFakeRouter(
  workspaces: WorkspaceDescriptor[],
  sidebarTargets?: SidebarShortcutWorkspaceTarget[],
): {
  deps: RedirectIfArchivingActiveWorkspaceDeps;
  routes: Href[];
} {
  const routes: Href[] = [];
  return {
    routes,
    deps: {
      navigateToRoute: (route) => {
        routes.push(route);
      },
      readWorkspaces: () => workspaces,
      ...(sidebarTargets ? { readSidebarTargets: () => sidebarTargets } : {}),
    },
  };
}

describe("redirectIfArchivingActiveWorkspace", () => {
  it("does not replace the route when archiving an inactive workspace", () => {
    const { deps, routes } = createFakeRouter([
      workspace({ id: "main", workspaceKind: "local_checkout" }),
      workspace({ id: "feature", name: "feature" }),
    ]);

    expect(
      redirectIfArchivingActiveWorkspace(
        {
          serverId: "server-1",
          workspaceId: "feature",
          activeWorkspaceSelection: { serverId: "server-1", workspaceId: "main" },
        },
        deps,
      ),
    ).toBe(false);

    expect(routes).toEqual([]);
  });

  it("replaces the route at action time when archiving the active workspace", () => {
    const { deps, routes } = createFakeRouter([
      workspace({ id: "main", workspaceKind: "local_checkout" }),
      workspace({ id: "feature", name: "feature" }),
    ]);

    expect(
      redirectIfArchivingActiveWorkspace(
        {
          serverId: "server-1",
          workspaceId: "feature",
          activeWorkspaceSelection: { serverId: "server-1", workspaceId: "feature" },
        },
        deps,
      ),
    ).toBe(true);

    expect(routes).toEqual(["/new?serverId=server-1&dir=%2Frepo&name=Project&projectId=project-1"]);
  });
});

function rows(...ids: string[]): SidebarShortcutWorkspaceTarget[] {
  return ids.map((workspaceId) => ({ serverId: "server-1", workspaceId }));
}

describe("findWorkspaceAfterArchive", () => {
  const workspaces = ["a", "b", "c"].map((id) => workspace({ id }));

  it("picks the row below the archived one", () => {
    expect(
      findWorkspaceAfterArchive({
        serverId: "server-1",
        workspaceId: "b",
        targets: rows("a", "b", "c"),
        workspaces,
      }),
    ).toEqual({ serverId: "server-1", workspaceId: "c" });
  });

  it("picks the row above when the archived one was last", () => {
    expect(
      findWorkspaceAfterArchive({
        serverId: "server-1",
        workspaceId: "c",
        targets: rows("a", "b", "c"),
        workspaces,
      }),
    ).toEqual({ serverId: "server-1", workspaceId: "b" });
  });

  it("skips rows that are archiving or archived in the same batch", () => {
    expect(
      findWorkspaceAfterArchive({
        serverId: "server-1",
        workspaceId: "a",
        targets: rows("a", "b", "c", "d"),
        workspaces: [
          workspace({ id: "a" }),
          workspace({ id: "b", archivingAt: "2026-12-14T00:00:00.000Z" }),
          workspace({ id: "c" }),
          workspace({ id: "d" }),
        ],
        alsoArchivingWorkspaceIds: new Set(["a", "c"]),
      }),
    ).toEqual({ serverId: "server-1", workspaceId: "d" });
  });

  it("returns null when the archived workspace is not a visible row or is the only one", () => {
    expect(
      findWorkspaceAfterArchive({
        serverId: "server-1",
        workspaceId: "b",
        targets: rows("a", "c"),
        workspaces,
      }),
    ).toBeNull();
    expect(
      findWorkspaceAfterArchive({
        serverId: "server-1",
        workspaceId: "a",
        targets: rows("a"),
        workspaces,
      }),
    ).toBeNull();
  });
});

describe("redirectIfArchivingActiveWorkspace with sidebar rows", () => {
  it("lands on the workspace below the archived one", () => {
    const { deps, routes } = createFakeRouter(
      ["a", "b", "c"].map((id) => workspace({ id })),
      rows("a", "b", "c"),
    );

    redirectIfArchivingActiveWorkspace(
      {
        serverId: "server-1",
        workspaceId: "b",
        activeWorkspaceSelection: { serverId: "server-1", workspaceId: "b" },
      },
      deps,
    );

    expect(routes).toEqual(["/h/server-1/workspace/c"]);
  });

  it("falls back to the new workspace screen when nothing else is listed", () => {
    const { deps, routes } = createFakeRouter([workspace({ id: "feature" })], rows("feature"));

    redirectIfArchivingActiveWorkspace(
      {
        serverId: "server-1",
        workspaceId: "feature",
        activeWorkspaceSelection: { serverId: "server-1", workspaceId: "feature" },
      },
      deps,
    );

    expect(routes).toEqual(["/new?serverId=server-1&dir=%2Frepo&name=Project&projectId=project-1"]);
  });
});
