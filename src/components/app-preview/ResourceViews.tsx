import { useEffect, useMemo, useState } from "react";
import { BrushCleaning, CloudDownload, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/cn";
import {
  type Action,
  type Container,
  HUB_RESULTS,
  type Image,
  type Network,
  type Volume,
  imageInUse,
  imageRef,
  isDangling,
  networkInUse,
  removedByVolumePrune,
  volumeInUse,
  volumeUsers,
} from "./model";
import {
  AppButton,
  Checkbox,
  ConfirmSheet,
  Controls,
  EmptyRow,
  Field,
  PageHeader,
  RowMenu,
  SearchField,
  Segmented,
  SelectInput,
  SettingRow,
  Sheet,
  Switch,
  Tag,
  TextInput,
  countNote,
  emptyTitle,
  mono,
  td,
  th,
} from "./parts";

const matches = (q: string, ...fields: string[]) => {
  const s = q.trim().toLowerCase();
  return !s || fields.some((f) => f.toLowerCase().includes(s));
};

function useSelection(validIds: string[]) {
  const [selected, setSelected] = useState<string[]>([]);
  const live = selected.filter((id) => validIds.includes(id));
  const toggle = (ids: string[], on: boolean) =>
    setSelected((s) =>
      on ? [...new Set([...s, ...ids])] : s.filter((id) => !ids.includes(id)),
    );
  return { live, toggle };
}

function SelectAll({
  ids,
  live,
  toggle,
  label,
}: {
  ids: string[];
  live: string[];
  toggle: (ids: string[], on: boolean) => void;
  label: string;
}) {
  const all = ids.length > 0 && ids.every((id) => live.includes(id));
  return (
    <Checkbox
      checked={all}
      indeterminate={!all && ids.some((id) => live.includes(id))}
      onChange={(on) => toggle(ids, on)}
      label={label}
    />
  );
}

/* ------------------------------------------------------------------ Images */

const IMAGE_TITLES = {
  all: "No images",
  used: "No images in use",
  dangling: "No dangling images",
};

export function ImagesView({
  images,
  containers,
  dispatch,
}: {
  images: Image[];
  containers: Container[];
  dispatch: (a: Action) => void;
}) {
  const [filter, setFilter] = useState<"all" | "used" | "dangling">("all");
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<"pull" | "prune" | null>(null);
  const sel = useSelection(images.map((i) => i.id));

  const visible = useMemo(
    () =>
      images.filter((i) => {
        if (filter === "used" && !imageInUse(i, containers)) return false;
        if (filter === "dangling" && !isDangling(i)) return false;
        return matches(query, i.name, i.tag);
      }),
    [images, containers, filter, query],
  );
  const deletable = sel.live.filter((id) =>
    images.some((i) => i.id === id && !imageInUse(i, containers)),
  );

  return (
    <div>
      <PageHeader
        title="Images"
        subtitle={`Manage your images${countNote(images.length, "image")}`}
        actions={
          <>
            <AppButton
              variant="primary"
              icon={CloudDownload}
              onClick={() => setDialog("pull")}
            >
              Pull Image
            </AppButton>
            <AppButton icon={BrushCleaning} onClick={() => setDialog("prune")}>
              Prune Unused
            </AppButton>
            {sel.live.length > 0 && (
              <AppButton
                variant="danger"
                icon={Trash2}
                disabled={deletable.length === 0}
                onClick={() =>
                  dispatch({ type: "images/delete", ids: deletable })
                }
              >
                Delete
              </AppButton>
            )}
          </>
        }
      />
      <Controls>
        <Segmented
          label="Filter images"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All" },
            { value: "used", label: "In Use" },
            { value: "dangling", label: "Dangling" },
          ]}
        />
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder="Search images..."
        />
      </Controls>
      <table className="w-full table-fixed border-collapse">
        <thead>
          <tr>
            <th className={cn(th, "w-10")}>
              <SelectAll
                ids={visible.map((i) => i.id)}
                live={sel.live}
                toggle={sel.toggle}
                label="Select all images"
              />
            </th>
            <th className={th}>Name</th>
            <th className={cn(th, "w-[24%]")}>Tag</th>
            <th className={cn(th, "hidden w-[112px] lg:table-cell")}>
              Created
            </th>
            <th className={cn(th, "hidden w-[84px] sm:table-cell")}>Size</th>
            <th className={cn(th, "w-[92px]")}>Status</th>
            <th className={cn(th, "w-12")}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {visible.map((i) => {
            const used = imageInUse(i, containers);
            return (
              <tr
                key={i.id}
                className="border-t border-app-line/70 hover:bg-white/[0.025]"
              >
                <td className={td}>
                  <Checkbox
                    checked={sel.live.includes(i.id)}
                    onChange={(on) => sel.toggle([i.id], on)}
                    label={`Select ${i.name}:${i.tag}`}
                  />
                </td>
                <td
                  className={cn(
                    td,
                    "truncate font-medium",
                    isDangling(i) ? "text-app-muted" : "text-app-text",
                  )}
                >
                  {i.name}
                </td>
                <td className={cn(td, mono, "truncate")}>{i.tag}</td>
                <td
                  className={cn(td, "hidden whitespace-nowrap lg:table-cell")}
                >
                  {i.created}
                </td>
                <td className={cn(td, mono, "hidden sm:table-cell")}>
                  {i.size}
                </td>
                <td className={td}>
                  <Tag tone={used ? "blue" : "muted"}>
                    {used ? "In use" : "Unused"}
                  </Tag>
                </td>
                <td className={cn(td, "text-right")}>
                  <RowMenu
                    label={`Actions for ${i.name}:${i.tag}`}
                    items={[
                      {
                        label: "Delete",
                        icon: Trash2,
                        danger: true,
                        blocked: used ? "Used by a container" : undefined,
                        onSelect: () =>
                          dispatch({ type: "images/delete", ids: [i.id] }),
                      },
                    ]}
                  />
                </td>
              </tr>
            );
          })}
          {visible.length === 0 && (
            <EmptyRow colSpan={7}>
              {images.length === 0
                ? "No images yet. Pull one with Pull Image. Images you pull or build from a terminal show up here too."
                : emptyTitle(IMAGE_TITLES[filter], query)}
            </EmptyRow>
          )}
        </tbody>
      </table>
      {dialog === "pull" && (
        <PullSheet
          onClose={() => setDialog(null)}
          onPulled={(image) => {
            dispatch({ type: "images/pull", image });
            setDialog(null);
            setFilter("all");
          }}
        />
      )}
      {dialog === "prune" && (
        <PruneImages
          images={images.filter((i) => !imageInUse(i, containers))}
          onPrune={(ids) => dispatch({ type: "images/delete", ids })}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}

function PruneImages({
  images,
  onPrune,
  onClose,
}: {
  images: Image[];
  onPrune: (ids: string[]) => void;
  onClose: () => void;
}) {
  const [scope, setScope] = useState<"all" | "dangling">("all");
  const inScope = {
    all: images,
    dangling: images.filter(isDangling),
  };
  const chosen = inScope[scope];
  return (
    <ConfirmSheet
      title="Prune unused images?"
      consequence="Tagged images you pulled can be pulled again, but images built on this machine have to be built again. This cannot be undone."
      itemsLabel="Images to remove"
      items={chosen.map((i) => ({
        name: isDangling(i) ? "sha256:9b1f6c0d42ae" : imageRef(i),
        note: i.size,
      }))}
      emptyMessage={
        scope === "all"
          ? "No unused images to remove."
          : "No dangling images to remove."
      }
      confirmText={
        chosen.length === 0
          ? "Nothing to Remove"
          : `Remove ${chosen.length} Image${chosen.length === 1 ? "" : "s"}`
      }
      onConfirm={() => onPrune(chosen.map((i) => i.id))}
      onClose={onClose}
    >
      <fieldset className="grid gap-2.5">
        <legend className="mb-2 text-[12.5px] font-medium text-app-text">
          Remove
        </legend>
        {(
          [
            [
              "all",
              "All unused images",
              <>
                Every image that no container uses, tagged or not, like{" "}
                <span className="whitespace-nowrap">docker image prune -a</span>
                .
              </>,
            ],
            [
              "dangling",
              "Dangling images only",
              "Only images without a tag, like docker image prune.",
            ],
          ] as const
        ).map(([value, label, description]) => (
          <label key={value} className="flex items-start gap-2.5">
            <input
              type="radio"
              name="prune-scope"
              checked={scope === value}
              onChange={() => setScope(value)}
              className="mt-0.5 size-3.5 shrink-0 accent-blue"
            />
            <span>
              <span className="block text-[12.5px] font-medium text-app-text">
                {label} ({inScope[value].length})
              </span>
              <span className="block text-[12px] text-app-muted">
                {description}
              </span>
            </span>
          </label>
        ))}
      </fieldset>
    </ConfirmSheet>
  );
}

const PULL_LAYERS = 6;

/** Runs a sample pull to the end and reports how far it is, in percent. */
function PullProgress({
  image,
  onDone,
}: {
  image: Image;
  onDone: (image: Image) => void;
}) {
  const [percent, setPercent] = useState(0);
  useEffect(() => {
    const timer = window.setTimeout(
      () => (percent >= 100 ? onDone(image) : setPercent(percent + 4)),
      percent >= 100 ? 350 : 70,
    );
    return () => clearTimeout(timer);
  }, [percent, image, onDone]);
  const [total, unit] = image.size.split(" ");
  const downloaded = ((Number(total) * percent) / 100).toFixed(1);
  const layers = Math.floor((PULL_LAYERS * percent) / 100);
  return (
    <div className="rounded-lg border border-app-line p-3.5 text-[12.5px] text-app-text">
      <p className="flex justify-between gap-3">
        <span>
          Pulling <span className="font-mono">{imageRef(image)}</span>
        </span>
        <span className="tabular-nums text-app-muted">{percent}%</span>
      </p>
      <div
        role="progressbar"
        aria-label="Pull progress"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/10"
      >
        <div
          className="h-full rounded-full bg-blue transition-[width] duration-100 ease-linear"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-2 text-[12px] tabular-nums text-app-muted">
        {downloaded} {unit} of {image.size} downloaded · {layers} of{" "}
        {PULL_LAYERS} layers ready
      </p>
    </div>
  );
}

function PullSheet({
  onClose,
  onPulled,
}: {
  onClose: () => void;
  onPulled: (i: Image) => void;
}) {
  const [query, setQuery] = useState("");
  const [pulling, setPulling] = useState<Image | null>(null);
  const results = HUB_RESULTS.filter((r) =>
    matches(query, r.name, r.description),
  );
  return (
    <Sheet
      title="Pull Image from Registry"
      onClose={onClose}
      footer={
        <AppButton onClick={pulling ? () => setPulling(null) : onClose}>
          {pulling ? "Cancel Pull" : "Cancel"}
        </AppButton>
      }
    >
      <div className="p-4">
        {pulling ? (
          <PullProgress image={pulling} onDone={onPulled} />
        ) : (
          <>
            <SearchField
              wide
              value={query}
              onChange={setQuery}
              placeholder="Search Docker Hub images..."
            />
            <ul className="mt-3 divide-y divide-app-line/70 rounded-lg border border-app-line">
              {results.map((r) => (
                <li
                  key={r.name}
                  className="flex items-center gap-3 px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-[12.5px] font-medium text-app-text">
                      {r.name}
                      <span className="ml-2 font-mono text-[11.5px] font-normal text-app-muted">
                        {r.tag}
                      </span>
                    </p>
                    <p className="truncate text-[12px] text-app-muted">
                      {r.description}
                    </p>
                  </div>
                  <AppButton
                    icon={CloudDownload}
                    onClick={() =>
                      setPulling({
                        id: `i-${r.name}-${r.tag}`,
                        name: r.name,
                        tag: r.tag,
                        created: "Just now",
                        size: r.size,
                      })
                    }
                  >
                    Pull
                  </AppButton>
                </li>
              ))}
              {results.length === 0 && (
                <li className="px-3 py-6 text-center text-[12.5px] text-app-muted">
                  No results in this sample. The app searches all of Docker Hub.
                </li>
              )}
            </ul>
          </>
        )}
      </div>
    </Sheet>
  );
}

/* ----------------------------------------------------------------- Volumes */

const VOLUME_TITLES = {
  all: "No volumes",
  used: "No volumes in use",
  unused: "No unused volumes",
};

/** Volumes a container uses are kept and named; the rest go once the phrase is typed. */
function DeleteVolumes({
  volumes,
  containers,
  onDelete,
  onClose,
}: {
  volumes: Volume[];
  containers: Container[];
  onDelete: (names: string[]) => void;
  onClose: () => void;
}) {
  const kept = volumes.filter((v) => volumeInUse(v, containers));
  const doomed = volumes.filter((v) => !volumeInUse(v, containers));
  const count = doomed.length;
  const one = count === 1;
  return (
    <ConfirmSheet
      title={
        count === 0
          ? kept.length === 1
            ? "This volume is in use"
            : "These volumes are in use"
          : one
            ? "Delete this volume?"
            : `Delete ${count} volumes?`
      }
      consequence={
        count === 0
          ? "Docker deletes a volume only when no container uses it, running or stopped. Delete those containers first."
          : one
            ? "The volume is deleted with every file in it. This cannot be undone."
            : "The volumes are deleted with every file in them. This cannot be undone."
      }
      itemsLabel="Volumes to delete"
      items={doomed.map((v) => ({ name: v.name, note: v.size }))}
      kept={{
        heading:
          count === 0
            ? undefined
            : `Kept because a container uses ${kept.length === 1 ? "it" : "them"}`,
        items: kept.map((v) => ({
          name: v.name,
          note: v.size,
          detail: `Used by ${volumeUsers(v, containers).join(", ")}`,
        })),
      }}
      phrase={
        doomed.every((v) => v.anonymous)
          ? undefined
          : one
            ? doomed[0].name
            : `delete ${count} volumes`
      }
      confirmText={
        count === 0
          ? "Nothing to Delete"
          : one
            ? "Delete Volume"
            : `Delete ${count} Volumes`
      }
      onConfirm={() => onDelete(doomed.map((v) => v.name))}
      onClose={onClose}
    />
  );
}

export function VolumesView({
  volumes,
  containers,
  dispatch,
}: {
  volumes: Volume[];
  containers: Container[];
  dispatch: (a: Action) => void;
}) {
  const [filter, setFilter] = useState<"all" | "used" | "unused">("all");
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<"prune" | string[] | null>(null);
  const sel = useSelection(volumes.map((v) => v.name));
  const visible = volumes.filter((v) => {
    const used = volumeInUse(v, containers);
    if (filter === "used" && !used) return false;
    if (filter === "unused" && used) return false;
    return matches(query, v.name, v.driver);
  });
  const pruned = volumes.filter((v) => removedByVolumePrune(v, containers));

  return (
    <div>
      <PageHeader
        title="Volumes"
        subtitle={`Manage your volumes${countNote(volumes.length, "volume")}`}
        actions={
          sel.live.length > 0 ? (
            <AppButton
              variant="danger"
              icon={Trash2}
              onClick={() => setDialog(sel.live)}
            >
              Delete
            </AppButton>
          ) : (
            <AppButton icon={BrushCleaning} onClick={() => setDialog("prune")}>
              Prune Unused
            </AppButton>
          )
        }
      />
      <Controls>
        <Segmented
          label="Filter volumes"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All" },
            { value: "used", label: "In Use" },
            { value: "unused", label: "Unused" },
          ]}
        />
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder="Search volumes..."
        />
      </Controls>
      <table className="w-full table-fixed border-collapse">
        <thead>
          <tr>
            <th className={cn(th, "w-10")}>
              <SelectAll
                ids={visible.map((v) => v.name)}
                live={sel.live}
                toggle={sel.toggle}
                label="Select all volumes"
              />
            </th>
            <th className={cn(th, "md:w-[30%]")}>Name</th>
            <th className={cn(th, "hidden w-[76px] sm:table-cell")}>Driver</th>
            <th className={cn(th, "hidden w-[76px] lg:table-cell")}>Scope</th>
            <th className={cn(th, "w-[88px]")}>Size</th>
            <th className={cn(th, "hidden md:table-cell")}>Mount Point</th>
            <th className={cn(th, "w-12")}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {visible.map((v) => (
            <tr
              key={v.name}
              className="border-t border-app-line/70 hover:bg-white/[0.025]"
            >
              <td className={td}>
                <Checkbox
                  checked={sel.live.includes(v.name)}
                  onChange={(on) => sel.toggle([v.name], on)}
                  label={`Select ${v.name}`}
                />
              </td>
              <td
                className={cn(td, "truncate font-medium text-app-text")}
                title={v.name}
              >
                {v.name}
              </td>
              <td className={cn(td, mono, "hidden sm:table-cell")}>
                {v.driver}
              </td>
              <td className={cn(td, "hidden lg:table-cell")}>{v.scope}</td>
              <td className={cn(td, mono, "whitespace-nowrap")}>{v.size}</td>
              <td
                className={cn(td, mono, "hidden truncate md:table-cell")}
                title={v.mount}
              >
                {v.mount}
              </td>
              <td className={cn(td, "text-right")}>
                <RowMenu
                  label={`Actions for ${v.name}`}
                  items={[
                    {
                      label: "Delete",
                      icon: Trash2,
                      danger: true,
                      onSelect: () => setDialog([v.name]),
                    },
                  ]}
                />
              </td>
            </tr>
          ))}
          {visible.length === 0 && (
            <EmptyRow colSpan={7}>
              {volumes.length === 0
                ? "No volumes yet. Volumes show up here once a container mounts one, or when you create one with docker volume create."
                : emptyTitle(VOLUME_TITLES[filter], query)}
            </EmptyRow>
          )}
        </tbody>
      </table>
      {dialog === "prune" && (
        <ConfirmSheet
          title="Prune anonymous volumes?"
          consequence="Removes every anonymous volume, the kind Docker creates for a container, that no container uses any more. Named volumes are kept, even when nothing uses them. This cannot be undone."
          itemsLabel="Volumes to remove"
          items={pruned.map((v) => ({ name: v.name, note: v.size }))}
          emptyMessage="No unused anonymous volumes to remove."
          confirmText={
            pruned.length === 0
              ? "Nothing to Remove"
              : `Remove ${pruned.length} Volume${pruned.length === 1 ? "" : "s"}`
          }
          onConfirm={() =>
            dispatch({
              type: "volumes/delete",
              names: pruned.map((v) => v.name),
            })
          }
          onClose={() => setDialog(null)}
        />
      )}
      {Array.isArray(dialog) && (
        <DeleteVolumes
          volumes={volumes.filter((v) => dialog.includes(v.name))}
          containers={containers}
          onDelete={(names) => dispatch({ type: "volumes/delete", names })}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- Networks */

const NETWORK_TITLES = {
  all: "No networks",
  system: "No system networks",
  others: "No custom networks",
};

const DRIVERS = {
  bridge:
    "A private network on this engine. Containers reach the outside world through NAT.",
  macvlan:
    "Gives every container its own MAC and IP address on a host interface.",
  ipvlan:
    "Gives every container an IP address on a host interface, sharing its MAC address.",
};

function CreateNetwork({
  networks,
  onCreate,
  onClose,
}: {
  networks: Network[];
  onCreate: (n: Network) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [driver, setDriver] = useState<keyof typeof DRIVERS>("bridge");
  const [internal, setInternal] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const trimmed = name.trim();
  const error = !trimmed
    ? "Network name is required"
    : !/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(trimmed)
      ? "Network name must start with a letter or digit and use only letters, digits, '_', '.' and '-'"
      : networks.some((n) => n.name === trimmed)
        ? `A network named "${trimmed}" already exists`
        : undefined;
  const create = () => {
    setSubmitted(true);
    if (error) return;
    const block = 20 + networks.length;
    onCreate({
      id: `n-${trimmed}`,
      name: trimmed,
      driver,
      created: "Just now",
      subnet: `172.${block}.0.0/16`,
      gateway: `172.${block}.0.1`,
      system: false,
    });
    onClose();
  };
  return (
    <Sheet
      size="sm"
      title="Create Network"
      description="Containers on the same network can reach each other by name."
      onClose={onClose}
      onSubmit={create}
      footer={
        <>
          <AppButton onClick={onClose}>Cancel</AppButton>
          <AppButton type="submit" variant="primary">
            Create
          </AppButton>
        </>
      }
    >
      <div className="grid gap-4 p-4">
        <Field label="Name" error={submitted ? error : undefined}>
          <TextInput
            data-autofocus
            placeholder="my-network"
            value={name}
            aria-invalid={submitted && Boolean(error)}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field label="Driver" hint={DRIVERS[driver]}>
          <SelectInput
            value={driver}
            onChange={(e) => setDriver(e.target.value as keyof typeof DRIVERS)}
          >
            {Object.keys(DRIVERS).map((d) => (
              <option key={d}>{d}</option>
            ))}
          </SelectInput>
        </Field>
        <div className="-mx-3.5">
          <SettingRow
            label="Internal"
            description="Containers can reach each other but not the outside world."
          >
            <Switch
              label="Internal"
              checked={internal}
              onChange={setInternal}
            />
          </SettingRow>
        </div>
      </div>
    </Sheet>
  );
}

export function NetworksView({
  networks,
  containers,
  dispatch,
}: {
  networks: Network[];
  containers: Container[];
  dispatch: (a: Action) => void;
}) {
  const [filter, setFilter] = useState<"all" | "system" | "others">("all");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const custom = networks.filter((n) => !n.system).map((n) => n.id);
  const sel = useSelection(custom);
  const visible = networks.filter((n) => {
    if (filter === "system" && !n.system) return false;
    if (filter === "others" && n.system) return false;
    return matches(query, n.name, n.driver);
  });
  const deletable = sel.live.filter((id) =>
    networks.some((n) => n.id === id && !networkInUse(n, containers)),
  );

  return (
    <div>
      <PageHeader
        title="Networks"
        subtitle={`Manage your networks and container connectivity${countNote(networks.length, "network")}`}
        actions={
          <>
            <AppButton
              variant="primary"
              icon={Plus}
              onClick={() => setCreating(true)}
            >
              Create Network
            </AppButton>
            {sel.live.length > 0 && (
              <AppButton
                variant="danger"
                icon={Trash2}
                disabled={deletable.length === 0}
                onClick={() =>
                  dispatch({ type: "networks/delete", ids: deletable })
                }
              >
                Delete
              </AppButton>
            )}
          </>
        }
      />
      <Controls>
        <Segmented
          label="Filter networks"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All" },
            { value: "system", label: "System" },
            { value: "others", label: "Others" },
          ]}
        />
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder="Search networks..."
        />
      </Controls>
      <table className="w-full table-fixed border-collapse">
        <thead>
          <tr>
            <th className={cn(th, "w-10")}>
              <SelectAll
                ids={visible.filter((n) => !n.system).map((n) => n.id)}
                live={sel.live}
                toggle={sel.toggle}
                label="Select all custom networks"
              />
            </th>
            <th className={th}>Name</th>
            <th className={cn(th, "hidden w-[76px] sm:table-cell")}>Driver</th>
            <th className={cn(th, "hidden w-[112px] xl:table-cell")}>
              Created
            </th>
            <th className={cn(th, "hidden w-[124px] md:table-cell")}>Subnet</th>
            <th className={cn(th, "hidden w-[104px] lg:table-cell")}>
              Gateway
            </th>
            <th className={cn(th, "w-[84px]")}>Type</th>
            <th className={cn(th, "w-12")}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {visible.map((n) => (
            <tr
              key={n.id}
              className="border-t border-app-line/70 hover:bg-white/[0.025]"
            >
              <td className={td}>
                {!n.system && (
                  <Checkbox
                    checked={sel.live.includes(n.id)}
                    onChange={(on) => sel.toggle([n.id], on)}
                    label={`Select ${n.name}`}
                  />
                )}
              </td>
              <td className={cn(td, "truncate font-medium text-app-text")}>
                {n.name}
              </td>
              <td className={cn(td, mono, "hidden sm:table-cell")}>
                {n.driver}
              </td>
              <td className={cn(td, "hidden whitespace-nowrap xl:table-cell")}>
                {n.created}
              </td>
              <td className={cn(td, mono, "hidden md:table-cell")}>
                {n.subnet}
              </td>
              <td className={cn(td, mono, "hidden lg:table-cell")}>
                {n.gateway}
              </td>
              <td className={td}>
                <Tag tone={n.system ? "muted" : "blue"}>
                  {n.system ? "System" : "Custom"}
                </Tag>
              </td>
              <td className={cn(td, "text-right")}>
                {!n.system && (
                  <RowMenu
                    label={`Actions for ${n.name}`}
                    items={[
                      {
                        label: "Delete",
                        icon: Trash2,
                        danger: true,
                        blocked: networkInUse(n, containers)
                          ? "In use by a running container"
                          : undefined,
                        onSelect: () =>
                          dispatch({ type: "networks/delete", ids: [n.id] }),
                      },
                    ]}
                  />
                )}
              </td>
            </tr>
          ))}
          {visible.length === 0 && (
            <EmptyRow colSpan={8}>
              {emptyTitle(NETWORK_TITLES[filter], query)}
            </EmptyRow>
          )}
        </tbody>
      </table>
      {creating && (
        <CreateNetwork
          networks={networks}
          onCreate={(network) => dispatch({ type: "networks/create", network })}
          onClose={() => setCreating(false)}
        />
      )}
    </div>
  );
}
