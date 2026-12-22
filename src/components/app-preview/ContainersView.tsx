import { Fragment, useMemo, useState } from "react";
import {
  BrushCleaning,
  ChevronRight,
  FileText,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Square,
  SquareTerminal,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { CreateContainer } from "./CreateContainer";
import {
  type Action,
  type Container,
  type ContainerState,
  type Image,
  type Network,
  type Volume,
  asksBeforeDeleting,
  canOpenTerminal,
  canPause,
  canRestart,
  canResume,
  canStart,
  canStop,
  groupStatus,
  needsForce,
  statusOf,
} from "./model";
import {
  AppButton,
  Checkbox,
  ConfirmSheet,
  Controls,
  EmptyRow,
  type MenuItem,
  PageHeader,
  RowMenu,
  SearchField,
  Segmented,
  StatusLabel,
  Tag,
  countNote,
  emptyTitle,
  mono,
  td,
  th,
} from "./parts";

type Filter = "all" | "running" | "stopped";

const EMPTY_TITLE: Record<Filter, string> = {
  all: "No containers",
  running: "No running containers",
  stopped: "No stopped containers",
};

/** Asks before containers are deleted, in the words of the app's own dialog. */
function DeleteDialog({
  containers,
  onConfirm,
  onClose,
}: {
  containers: Container[];
  onConfirm: () => void;
  onClose: () => void;
}) {
  const count = containers.length;
  const force = containers.some(needsForce);
  const verb = force ? "Force delete" : "Delete";
  const button = force ? "Force Delete" : "Delete";
  const kills =
    count === 1
      ? "The container is killed without a graceful shutdown and deleted with the files it wrote outside its volumes. Its volumes are kept."
      : "Containers that are not stopped are killed without a graceful shutdown, and each container is deleted with the files it wrote outside its volumes. Their volumes are kept.";
  const deletes =
    "Each container is deleted with the files it wrote outside its volumes. Their volumes are kept.";
  return (
    <ConfirmSheet
      title={
        count === 1 ? `${verb} this container?` : `${verb} ${count} containers?`
      }
      consequence={`${force ? kills : deletes} This cannot be undone.`}
      itemsLabel="Containers to delete"
      items={containers.map((c) => ({
        name: c.name,
        note: needsForce(c) ? statusOf(c.state).label : undefined,
      }))}
      confirmText={
        count === 1 ? `${button} Container` : `${button} ${count} Containers`
      }
      onConfirm={onConfirm}
      onClose={onClose}
    />
  );
}

export function ContainersView({
  containers,
  images,
  volumes,
  networks,
  dispatch,
  onRestart,
  onLogs,
  onTerminal,
}: {
  containers: Container[];
  images: Image[];
  volumes: Volume[];
  networks: Network[];
  dispatch: (a: Action) => void;
  onRestart: (ids: string[]) => void;
  onLogs: (c: Container) => void;
  onTerminal: (c: Container) => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [dialog, setDialog] = useState<"create" | "prune" | string[] | null>(
    null,
  );
  const closeDialog = () => setDialog(null);

  const visible = useMemo(
    () =>
      containers.filter((c) => {
        if (filter === "running" && c.state !== "running") return false;
        if (filter === "stopped" && c.state === "running") return false;
        const q = query.trim().toLowerCase();
        return !q || c.name.includes(q) || c.image.includes(q);
      }),
    [containers, filter, query],
  );

  const groups = useMemo(() => {
    const byProject = new Map<string, Container[]>();
    const standalone: Container[] = [];
    for (const c of visible) {
      if (c.project)
        byProject.set(c.project, [...(byProject.get(c.project) ?? []), c]);
      else standalone.push(c);
    }
    return { projects: [...byProject.entries()], standalone };
  }, [visible]);

  const live = selected.filter((id) => containers.some((c) => c.id === id));
  const selectedRows = containers.filter((c) => live.includes(c.id));
  const toggle = (ids: string[], on: boolean) =>
    setSelected((s) =>
      on ? [...new Set([...s, ...ids])] : s.filter((id) => !ids.includes(id)),
    );
  const set = (ids: string[], state: ContainerState) =>
    dispatch({ type: "containers/set", ids, state });
  const remove = (ids: string[]) => {
    dispatch({ type: "containers/delete", ids });
    setSelected((s) => s.filter((id) => !ids.includes(id)));
  };
  const askToRemove = (targets: Container[]) => {
    const ids = targets.map((c) => c.id);
    if (asksBeforeDeleting(targets)) setDialog(ids);
    else remove(ids);
  };
  /** A bulk action reaches only the containers whose state allows it. */
  const idsWhere = (cs: Container[], allows: (c: Container) => boolean) =>
    cs.filter(allows).map((c) => c.id);

  const menuFor = (c: Container): MenuItem[] => {
    const items: MenuItem[] = [];
    if (canStart(c))
      items.push({
        label: "Start",
        icon: Play,
        onSelect: () => set([c.id], "running"),
      });
    if (canStop(c))
      items.push({
        label: "Stop",
        icon: Square,
        onSelect: () => set([c.id], "exited"),
      });
    if (canPause(c))
      items.push({
        label: "Pause",
        icon: Pause,
        onSelect: () => set([c.id], "paused"),
      });
    if (canResume(c))
      items.push({
        label: "Resume",
        icon: Play,
        onSelect: () => set([c.id], "running"),
      });
    if (canRestart(c))
      items.push({
        label: "Restart",
        icon: RotateCcw,
        onSelect: () => onRestart([c.id]),
      });
    if (canOpenTerminal(c))
      items.push({
        label: "Terminal",
        icon: SquareTerminal,
        onSelect: () => onTerminal(c),
      });
    items.push({ label: "Logs", icon: FileText, onSelect: () => onLogs(c) });
    items.push({
      label: needsForce(c) ? "Force Delete" : "Delete",
      icon: Trash2,
      danger: true,
      onSelect: () => askToRemove([c]),
    });
    return items;
  };

  const stopped = containers.filter(canStart);
  const bulk = selectedRows.length > 0 && (
    <>
      {selectedRows.some(canStart) && (
        <AppButton
          icon={Play}
          onClick={() => set(idsWhere(selectedRows, canStart), "running")}
        >
          Start
        </AppButton>
      )}
      {selectedRows.some(canStop) && (
        <AppButton
          icon={Square}
          onClick={() => set(idsWhere(selectedRows, canStop), "exited")}
        >
          Stop
        </AppButton>
      )}
      {selectedRows.some(canPause) && (
        <AppButton
          icon={Pause}
          onClick={() => set(idsWhere(selectedRows, canPause), "paused")}
        >
          Pause
        </AppButton>
      )}
      {selectedRows.some(canResume) && (
        <AppButton
          icon={Play}
          onClick={() => set(idsWhere(selectedRows, canResume), "running")}
        >
          Resume
        </AppButton>
      )}
      {selectedRows.some(canRestart) && (
        <AppButton
          icon={RotateCcw}
          onClick={() => onRestart(idsWhere(selectedRows, canRestart))}
        >
          Restart
        </AppButton>
      )}
      <AppButton
        variant="danger"
        icon={Trash2}
        onClick={() => askToRemove(selectedRows)}
      >
        {selectedRows.some(needsForce) ? "Force Delete" : "Delete"}
      </AppButton>
    </>
  );

  const allIds = visible.map((c) => c.id);
  const allSelected =
    allIds.length > 0 && allIds.every((id) => live.includes(id));

  const row = (c: Container, nested: boolean) => (
    <tr
      key={c.id}
      className="border-t border-app-line/70 transition-colors hover:bg-white/[0.025]"
    >
      <td className={cn(td, "w-10")}>
        <Checkbox
          checked={live.includes(c.id)}
          onChange={(on) => toggle([c.id], on)}
          label={`Select ${c.name}`}
        />
      </td>
      <td className={td}>
        <span
          className={cn(
            "block truncate font-medium text-app-text",
            nested && "pl-5",
          )}
        >
          {c.name}
        </span>
      </td>
      <td className={cn(td, mono, "hidden sm:table-cell")}>{c.image}</td>
      <td className={td}>
        <StatusLabel status={statusOf(c.state)} />
      </td>
      <td className={cn(td, "hidden whitespace-nowrap lg:table-cell")}>
        {c.created}
      </td>
      <td className={cn(td, mono, "hidden md:table-cell")}>
        {needsForce(c) && c.ports.length > 0 ? (
          <span className="text-blue underline decoration-blue/35 underline-offset-2">
            {c.ports.join(", ")}
          </span>
        ) : (
          "-"
        )}
      </td>
      <td className={cn(td, "w-12 text-right")}>
        <RowMenu items={menuFor(c)} label={`Actions for ${c.name}`} />
      </td>
    </tr>
  );

  return (
    <div>
      <PageHeader
        title="Containers"
        subtitle={`Manage your containers${countNote(containers.length, "container")}`}
        actions={
          <>
            {bulk || (
              <AppButton
                icon={BrushCleaning}
                onClick={() => setDialog("prune")}
              >
                Prune Stopped
              </AppButton>
            )}
            <AppButton
              variant="primary"
              icon={Plus}
              onClick={() => setDialog("create")}
            >
              Create Container
            </AppButton>
          </>
        }
      />
      <Controls>
        <Segmented
          label="Filter containers"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All" },
            { value: "running", label: "Running" },
            { value: "stopped", label: "Stopped" },
          ]}
        />
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder="Search containers..."
        />
      </Controls>
      <table className="w-full table-fixed border-collapse">
        <thead>
          <tr>
            <th className={cn(th, "w-10")}>
              <Checkbox
                checked={allSelected}
                indeterminate={
                  !allSelected && allIds.some((id) => live.includes(id))
                }
                onChange={(on) => toggle(allIds, on)}
                label="Select all containers"
              />
            </th>
            <th className={th}>Name</th>
            <th className={cn(th, "hidden w-[30%] sm:table-cell")}>Image</th>
            <th className={cn(th, "w-[128px]")}>Status</th>
            <th className={cn(th, "hidden w-[112px] lg:table-cell")}>
              Created
            </th>
            <th className={cn(th, "hidden w-[108px] md:table-cell")}>Ports</th>
            <th className={cn(th, "w-12")}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {groups.projects.map(([project, members]) => {
            const open = !collapsed.includes(project);
            return (
              <Fragment key={project}>
                <tr className="border-t border-app-line/70 bg-white/[0.015]">
                  <td className={cn(td, "w-10")}>
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-label={`${open ? "Collapse" : "Expand"} ${project}`}
                      onClick={() =>
                        setCollapsed((s) =>
                          open
                            ? [...s, project]
                            : s.filter((p) => p !== project),
                        )
                      }
                      className="-ml-1 grid size-6 place-items-center rounded text-app-muted hover:bg-white/[0.07] hover:text-app-text"
                    >
                      <ChevronRight
                        className={cn(
                          "size-4 transition-transform duration-200",
                          open && "rotate-90",
                        )}
                        strokeWidth={2}
                      />
                    </button>
                  </td>
                  <td className={cn(td, "font-semibold text-app-text")}>
                    {project}
                  </td>
                  <td className={cn(td, "hidden sm:table-cell")}>
                    <Tag>{members.length} containers</Tag>
                  </td>
                  <td className={td}>
                    <StatusLabel status={groupStatus(members)} />
                  </td>
                  <td className={cn(td, "hidden lg:table-cell")}>-</td>
                  <td className={cn(td, "hidden md:table-cell")}>-</td>
                  <td className={cn(td, "w-12 text-right")}>
                    <RowMenu
                      label={`Actions for ${project}`}
                      items={[
                        ...(members.some(canStart)
                          ? [
                              {
                                label: "Start",
                                icon: Play,
                                onSelect: () =>
                                  set(idsWhere(members, canStart), "running"),
                              },
                            ]
                          : []),
                        ...(members.some(canStop)
                          ? [
                              {
                                label: "Stop",
                                icon: Square,
                                onSelect: () =>
                                  set(idsWhere(members, canStop), "exited"),
                              },
                            ]
                          : []),
                        {
                          label: members.some(needsForce)
                            ? "Force Delete"
                            : "Delete",
                          icon: Trash2,
                          danger: true,
                          onSelect: () => askToRemove(members),
                        },
                      ]}
                    />
                  </td>
                </tr>
                {open && members.map((m) => row(m, true))}
              </Fragment>
            );
          })}
          {groups.standalone.map((c) => row(c, false))}
          {visible.length === 0 && (
            <EmptyRow colSpan={7}>
              {containers.length === 0
                ? "No containers yet. Create one with Create Container, or start one from a terminal with docker run."
                : emptyTitle(EMPTY_TITLE[filter], query)}
            </EmptyRow>
          )}
        </tbody>
      </table>
      {dialog === "create" && (
        <CreateContainer
          containers={containers}
          images={images}
          volumes={volumes}
          networks={networks}
          dispatch={dispatch}
          onClose={closeDialog}
        />
      )}
      {dialog === "prune" && (
        <ConfirmSheet
          title="Prune stopped containers?"
          consequence="Every stopped container is deleted with the files it wrote outside its volumes. Their volumes are kept. This cannot be undone."
          itemsLabel="Containers to remove"
          items={stopped.map((c) => ({
            name: c.name,
            note: statusOf(c.state).label,
          }))}
          emptyMessage="No stopped containers to remove."
          confirmText={
            stopped.length === 0
              ? "Nothing to Remove"
              : `Remove ${stopped.length} Container${stopped.length === 1 ? "" : "s"}`
          }
          onConfirm={() => remove(stopped.map((c) => c.id))}
          onClose={closeDialog}
        />
      )}
      {Array.isArray(dialog) && (
        <DeleteDialog
          containers={containers.filter((c) => dialog.includes(c.id))}
          onConfirm={() => remove(dialog)}
          onClose={closeDialog}
        />
      )}
    </div>
  );
}
