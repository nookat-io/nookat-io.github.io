import { type ReactNode, useMemo, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Copy,
  Database,
  FolderOpen,
  Plus,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/cn";
import {
  type Action,
  type Container,
  type Image,
  type Network,
  type RestartPolicy,
  type Volume,
  imageRef,
  isDangling,
} from "./model";
import {
  AppButton,
  Checkbox,
  Field,
  FieldError,
  SearchField,
  SelectInput,
  Sheet,
  Switch,
  TextInput,
} from "./parts";

const STEPS = [
  {
    id: "image",
    title: "Image",
    about: "Pick the local image the container runs.",
  },
  {
    id: "general",
    title: "General",
    about:
      "Name the container and override how it runs. Everything here is optional.",
  },
  {
    id: "ports",
    title: "Ports",
    about: "Publish container ports on this machine.",
  },
  {
    id: "storage",
    title: "Storage",
    about: "Keep data in named volumes or share folders from this machine.",
  },
  {
    id: "environment",
    title: "Environment",
    about: "Set environment variables.",
  },
  {
    id: "network",
    title: "Network and resources",
    about: "Attach the container to a network and limit its CPU and memory.",
  },
  {
    id: "review",
    title: "Review",
    about: "Check the settings, then create the container.",
  },
] as const;

type StepId = (typeof STEPS)[number]["id"];

const RESTART_POLICIES: { value: RestartPolicy; label: string }[] = [
  { value: "no", label: "No" },
  { value: "always", label: "Always" },
  { value: "unless-stopped", label: "Unless stopped" },
  { value: "on-failure", label: "On failure" },
];

type PortRow = { id: number; container: string; host: string };
type MountRow = {
  id: number;
  kind: "volume" | "bind";
  source: string;
  target: string;
  readOnly: boolean;
};
type EnvRow = { id: number; name: string; value: string };

type Form = {
  image: string;
  name: string;
  command: string;
  restart: RestartPolicy;
  ports: PortRow[];
  mounts: MountRow[];
  env: EnvRow[];
  network: string;
  cpus: string;
  memory: string;
  start: boolean;
};

const EMPTY: Form = {
  image: "",
  name: "",
  command: "",
  restart: "no",
  ports: [],
  mounts: [],
  env: [],
  network: "",
  cpus: "",
  memory: "",
  start: true,
};

const OBJECT_NAME = /^[a-zA-Z0-9][a-zA-Z0-9_.-]+$/;
const ENV_NAME = /^[A-Za-z_][A-Za-z0-9_.-]*$/;
const NAME_RULE =
  "at least two characters: letters, digits, '_', '.' or '-', starting with a letter or digit";

const nextId = (rows: { id: number }[]) =>
  Math.max(0, ...rows.map((row) => row.id)) + 1;

const isPort = (value: string) =>
  /^\d+$/.test(value.trim()) && +value >= 1 && +value <= 65535;

const filled = <T extends object>(rows: T[], keys: (keyof T)[]) =>
  rows.filter((row) => keys.some((key) => String(row[key]).trim() !== ""));

const filledPorts = (f: Form) => filled(f.ports, ["container", "host"]);
const filledMounts = (f: Form) => filled(f.mounts, ["source", "target"]);
const filledEnv = (f: Form) => filled(f.env, ["name", "value"]);

/** Errors by step, then by field ("name") or row ("3"). */
function validate(form: Form, containers: Container[]) {
  const errors: Record<StepId, Record<string, string>> = {
    image: {},
    general: {},
    ports: {},
    storage: {},
    environment: {},
    network: {},
    review: {},
  };
  if (!form.image) errors.image.image = "Choose an image to continue";

  const name = form.name.trim();
  if (name && !OBJECT_NAME.test(name)) errors.general.name = `Use ${NAME_RULE}`;
  else if (containers.some((c) => c.name === name))
    errors.general.name = `A container named ${name} already exists`;

  const hosts = new Set<string>();
  for (const row of filledPorts(form)) {
    const host = row.host.trim();
    if (!isPort(row.container))
      errors.ports[row.id] = "Enter a container port from 1 to 65535";
    else if (host && !isPort(host))
      errors.ports[row.id] =
        "Enter a port from 1 to 65535, or leave it empty for a random port";
    else if (host && hosts.has(host))
      errors.ports[row.id] =
        `Host port ${host}/tcp is already used by another mapping`;
    hosts.add(host);
  }

  for (const row of filledMounts(form)) {
    const source = row.source.trim();
    if (row.kind === "volume" && !OBJECT_NAME.test(source))
      errors.storage[row.id] = `Volume names use ${NAME_RULE}`;
    else if (row.kind === "bind" && !/^(\/|[A-Za-z]:[\\/])/.test(source))
      errors.storage[row.id] =
        "Enter an absolute host path such as /Users/me/project";
    else if (!/^\/./.test(row.target.trim()))
      errors.storage[row.id] = "Enter an absolute container path such as /data";
  }

  for (const row of filledEnv(form))
    if (!ENV_NAME.test(row.name.trim()))
      errors.environment[row.id] =
        "Names start with a letter or '_' and use only letters, digits, '_', '.' or '-'";

  const cpus = form.cpus.trim();
  if (cpus && !(+cpus >= 0.01 && +cpus <= 1024))
    errors.network.cpus =
      "Enter a number of CPUs from 0.01 to 1024, or leave it empty for no limit";
  const memory = form.memory.trim();
  if (memory && !(/^\d+$/.test(memory) && +memory >= 6))
    errors.network.memory =
      "Enter a memory limit from 6 MiB, or leave it empty for no limit";
  if (["host", "none"].includes(form.network) && filledPorts(form).length > 0)
    errors.network.network = `Port mappings cannot be used with the ${form.network} network; remove them in the Ports step`;
  return errors;
}

const quote = (word: string) =>
  /^[A-Za-z0-9_@%+=:,./-]+$/.test(word)
    ? word
    : `'${word.replaceAll("'", `'\\''`)}'`;

/** The same command the app's review step shows and copies. */
function dockerCommand(form: Form): string {
  const args = form.start ? ["docker", "run", "-d"] : ["docker", "create"];
  if (form.name.trim()) args.push("--name", form.name.trim());
  if (form.restart !== "no") args.push("--restart", form.restart);
  for (const p of filledPorts(form))
    args.push(
      "-p",
      [p.host.trim(), p.container.trim()].filter(Boolean).join(":"),
    );
  for (const m of filledMounts(form))
    args.push(
      "--mount",
      `type=${m.kind},source=${m.source.trim()},target=${m.target.trim()}${m.readOnly ? ",readonly" : ""}`,
    );
  for (const e of filledEnv(form))
    args.push("-e", `${e.name.trim()}=${e.value}`);
  if (form.network) args.push("--network", form.network);
  if (form.cpus.trim()) args.push("--cpus", form.cpus.trim());
  if (form.memory.trim()) args.push("--memory", `${form.memory.trim()}m`);
  args.push(form.image);
  const command = form.command.trim();
  return [...args.map(quote), ...(command ? [command] : [])].join(" ");
}

export function CreateContainer({
  containers,
  images,
  volumes,
  networks,
  dispatch,
  onClose,
}: {
  containers: Container[];
  images: Image[];
  volumes: Volume[];
  networks: Network[];
  dispatch: (a: Action) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<Form>(EMPTY);
  const [index, setIndex] = useState(0);
  const errors = useMemo(() => validate(form, containers), [form, containers]);
  const step = STEPS[index];
  const invalid = (id: StepId) => Object.keys(errors[id]).length > 0;
  const firstInvalid = STEPS.findIndex((s) => invalid(s.id));
  const canVisit = (i: number) => firstInvalid === -1 || i <= firstInvalid;
  const isReview = step.id === "review";

  const update = (changes: Partial<Form>) =>
    setForm((f) => ({ ...f, ...changes }));

  const create = () => {
    const id = `c-new-${Date.now()}`;
    dispatch({
      type: "containers/create",
      volumes: filledMounts(form)
        .filter((m) => m.kind === "volume")
        .map((m) => m.source.trim()),
      container: {
        id,
        name: form.name.trim() || "quiet_harbor",
        image: form.image,
        state: form.start ? "running" : "created",
        created: "Just now",
        ports: filledPorts(form).map((p, i) =>
          [p.host.trim() || String(55000 + i), p.container.trim()].join(":"),
        ),
        network: form.network || "bridge",
        restartPolicy: form.restart,
      },
    });
    onClose();
  };

  const advance = () => {
    if (isReview) create();
    else if (!invalid(step.id)) setIndex(index + 1);
  };

  return (
    <Sheet
      size="lg"
      title="Create Container"
      description="Configure a new container step by step."
      onClose={onClose}
      onSubmit={advance}
      footer={
        <>
          <span className="mr-auto text-[12px] text-app-muted tabular-nums">
            Step {index + 1} of {STEPS.length}
          </span>
          <AppButton onClick={onClose}>Cancel</AppButton>
          <AppButton
            icon={ChevronLeft}
            disabled={index === 0}
            onClick={() => setIndex(index - 1)}
          >
            Back
          </AppButton>
          {isReview ? (
            <AppButton type="submit" variant="primary">
              {form.start ? "Create and start" : "Create"}
            </AppButton>
          ) : (
            <AppButton
              type="submit"
              variant="primary"
              disabled={invalid(step.id)}
            >
              Next
              <ChevronRight className="-mr-1 size-3.5" strokeWidth={2} />
            </AppButton>
          )}
        </>
      }
    >
      <div className="flex h-full">
        <ol
          aria-label="Wizard steps"
          className="hidden w-[212px] shrink-0 overflow-y-auto border-r border-app-line bg-app-side p-2 lg:block"
        >
          {STEPS.map((s, i) => {
            const current = i === index;
            const wrong = i < index && invalid(s.id);
            const done = i < index && !wrong;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  aria-current={current ? "step" : undefined}
                  disabled={!canVisit(i)}
                  onClick={() => setIndex(i)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[12.5px] transition-colors disabled:opacity-50",
                    current
                      ? "bg-white/[0.08] font-medium text-app-text"
                      : "text-app-muted enabled:hover:bg-white/[0.04] enabled:hover:text-app-text",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid size-5 shrink-0 place-items-center rounded-full border border-app-line text-[11px] tabular-nums",
                      current && "border-blue-strong bg-blue-strong text-white",
                      done && "border-blue text-blue",
                      wrong && "border-app-danger text-app-danger",
                    )}
                  >
                    {done ? (
                      <Check className="size-3" strokeWidth={2.5} />
                    ) : wrong ? (
                      <CircleAlert className="size-3" strokeWidth={2.5} />
                    ) : (
                      i + 1
                    )}
                  </span>
                  {s.title}
                </button>
              </li>
            );
          })}
        </ol>
        <section
          key={step.id}
          aria-label={step.title}
          className="scroll-dark min-w-0 flex-1 space-y-4 overflow-y-auto p-4"
        >
          <div>
            <h5 className="text-[13.5px] font-semibold text-app-text">
              {step.title}
            </h5>
            <p className="mt-0.5 text-[12px] text-app-muted">{step.about}</p>
          </div>
          {step.id === "image" && (
            <ImageStep form={form} images={images} update={update} />
          )}
          {step.id === "general" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Name"
                error={errors.general.name}
                hint="Leave empty and Docker picks a random name."
              >
                <TextInput
                  value={form.name}
                  aria-invalid={Boolean(errors.general.name)}
                  onChange={(e) => update({ name: e.target.value })}
                  placeholder="my-container"
                />
              </Field>
              <Field label="Restart policy">
                <SelectInput
                  value={form.restart}
                  onChange={(e) =>
                    update({ restart: e.target.value as RestartPolicy })
                  }
                >
                  {RESTART_POLICIES.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </SelectInput>
              </Field>
              <div className="sm:col-span-2">
                <Field
                  label="Command"
                  hint="Leave empty to run the image default command."
                >
                  <TextInput
                    value={form.command}
                    onChange={(e) => update({ command: e.target.value })}
                    placeholder="Image default"
                    className="font-mono"
                  />
                </Field>
              </div>
            </div>
          )}
          {step.id === "ports" && (
            <Rows
              rows={form.ports}
              errors={errors.ports}
              empty="No ports are published. Other containers on the same network can still reach this one."
              noun="port mapping"
              onChange={(ports) => update({ ports })}
              render={(row, set) => (
                <>
                  <TextInput
                    aria-label="Container port"
                    inputMode="numeric"
                    placeholder="Container port, 80"
                    value={row.container}
                    onChange={(e) => set({ container: e.target.value })}
                  />
                  <TextInput
                    aria-label="Host port"
                    inputMode="numeric"
                    placeholder="Host port, random"
                    value={row.host}
                    onChange={(e) => set({ host: e.target.value })}
                  />
                </>
              )}
              actions={
                <AppButton
                  icon={Plus}
                  onClick={() =>
                    update({
                      ports: [
                        ...form.ports,
                        { id: nextId(form.ports), container: "", host: "" },
                      ],
                    })
                  }
                >
                  Add port
                </AppButton>
              }
            />
          )}
          {step.id === "storage" && (
            <Rows
              rows={form.mounts}
              errors={errors.storage}
              empty="Nothing is mounted. Data written inside the container is lost when it is removed."
              noun="mount"
              onChange={(mounts) => update({ mounts })}
              render={(row, set) => (
                <>
                  <TextInput
                    aria-label={row.kind === "volume" ? "Volume" : "Host path"}
                    placeholder={
                      row.kind === "volume"
                        ? "Volume, app-data"
                        : "/Users/me/project"
                    }
                    value={row.source}
                    onChange={(e) => set({ source: e.target.value })}
                  />
                  <TextInput
                    aria-label="Container path"
                    placeholder="Container path, /data"
                    value={row.target}
                    onChange={(e) => set({ target: e.target.value })}
                  />
                  <label className="flex shrink-0 items-center gap-1.5 text-[12px] text-app-muted">
                    <Checkbox
                      label="Read-only"
                      checked={row.readOnly}
                      onChange={(readOnly) => set({ readOnly })}
                    />
                    Read-only
                  </label>
                </>
              )}
              actions={(["volume", "bind"] as const).map((kind) => (
                <AppButton
                  key={kind}
                  icon={kind === "volume" ? Database : FolderOpen}
                  onClick={() =>
                    update({
                      mounts: [
                        ...form.mounts,
                        {
                          id: nextId(form.mounts),
                          kind,
                          source: "",
                          target: "",
                          readOnly: false,
                        },
                      ],
                    })
                  }
                >
                  {kind === "volume" ? "Add volume" : "Add bind mount"}
                </AppButton>
              ))}
            />
          )}
          {step.id === "environment" && (
            <Rows
              rows={form.env}
              errors={errors.environment}
              noun="variable"
              onChange={(env) => update({ env })}
              render={(row, set) => (
                <>
                  <TextInput
                    aria-label="Variable name"
                    placeholder="NAME"
                    className="font-mono"
                    value={row.name}
                    onChange={(e) => set({ name: e.target.value })}
                  />
                  <TextInput
                    aria-label="Variable value"
                    placeholder="value"
                    className="font-mono"
                    value={row.value}
                    onChange={(e) => set({ value: e.target.value })}
                  />
                </>
              )}
              actions={
                <AppButton
                  icon={Plus}
                  onClick={() =>
                    update({
                      env: [
                        ...form.env,
                        { id: nextId(form.env), name: "", value: "" },
                      ],
                    })
                  }
                >
                  Add variable
                </AppButton>
              }
            />
          )}
          {step.id === "network" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field
                  label="Network"
                  error={errors.network.network}
                  hint="Containers on the same user-defined network reach each other by name."
                >
                  <SelectInput
                    value={form.network}
                    onChange={(e) => update({ network: e.target.value })}
                  >
                    <option value="">Default bridge network</option>
                    {networks
                      .filter((n) => n.name !== "bridge")
                      .map((n) => (
                        <option key={n.id} value={n.name}>
                          {n.name === "host"
                            ? "host (shares this machine's network)"
                            : n.name === "none"
                              ? "none (no networking)"
                              : n.name}
                        </option>
                      ))}
                  </SelectInput>
                </Field>
              </div>
              <Field
                label="CPU limit"
                error={errors.network.cpus}
                hint="In CPUs, for example 0.5 or 2. Empty means no limit."
              >
                <TextInput
                  inputMode="decimal"
                  placeholder="No limit"
                  value={form.cpus}
                  onChange={(e) => update({ cpus: e.target.value })}
                />
              </Field>
              <Field
                label="Memory limit (MiB)"
                error={errors.network.memory}
                hint="Empty means no limit."
              >
                <TextInput
                  inputMode="numeric"
                  placeholder="No limit"
                  value={form.memory}
                  onChange={(e) => update({ memory: e.target.value })}
                />
              </Field>
            </div>
          )}
          {isReview && (
            <ReviewStep form={form} volumes={volumes} update={update} />
          )}
        </section>
      </div>
    </Sheet>
  );
}

function ImageStep({
  form,
  images,
  update,
}: {
  form: Form;
  images: Image[];
  update: (changes: Partial<Form>) => void;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const local = images.filter((i) => !isDangling(i));
  const visible = local.filter((i) => imageRef(i).toLowerCase().includes(q));
  return (
    <div className="grid gap-3">
      <SearchField
        wide
        value={query}
        onChange={setQuery}
        placeholder="Search local images..."
      />
      <p className="flex flex-wrap justify-between gap-x-4 text-[12px] text-app-muted">
        {form.image ? "Selected image" : "No image selected yet"}
        <span className="font-mono text-app-text">{form.image}</span>
      </p>
      {visible.length === 0 ? (
        <Placeholder>
          {local.length === 0
            ? "There are no local images yet. Pull one on the Images page first."
            : `No local image matches "${query.trim()}".`}
        </Placeholder>
      ) : (
        <ul
          aria-label="Local images"
          className="divide-y divide-app-line/70 overflow-hidden rounded-md border border-app-line"
        >
          {visible.map((i) => {
            const selected = imageRef(i) === form.image;
            return (
              <li key={i.id}>
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => update({ image: imageRef(i) })}
                  className={cn(
                    "flex w-full items-center gap-2.5 px-3 py-2 text-left text-[12.5px] transition-colors -outline-offset-2 hover:bg-white/[0.05]",
                    selected && "bg-white/[0.06]",
                  )}
                >
                  <Check
                    aria-hidden="true"
                    className={cn(
                      "size-3.5 shrink-0 text-blue",
                      !selected && "invisible",
                    )}
                    strokeWidth={2.5}
                  />
                  <span className="min-w-0 flex-1 break-all font-mono text-[12px] text-app-text">
                    {imageRef(i)}
                  </span>
                  <span className="shrink-0 text-[11.5px] text-app-muted">
                    {i.size}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Placeholder({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-md border border-dashed border-app-line p-5 text-center text-[12.5px] text-app-muted">
      {children}
    </p>
  );
}

function Rows<T extends { id: number }>({
  rows,
  errors,
  empty,
  noun,
  onChange,
  render,
  actions,
}: {
  rows: T[];
  errors: Record<string, string>;
  empty?: string;
  noun: string;
  onChange: (rows: T[]) => void;
  render: (row: T, set: (changes: Partial<T>) => void) => ReactNode;
  actions: ReactNode;
}) {
  return (
    <div className="grid gap-3">
      {rows.length === 0 && empty && <Placeholder>{empty}</Placeholder>}
      {rows.map((row, i) => (
        <fieldset key={row.id} className="grid min-w-0 gap-1.5">
          <legend className="sr-only">
            {noun} {i + 1}
          </legend>
          <div className="flex flex-col gap-2 rounded-md border border-app-line p-2 sm:flex-row sm:items-center sm:border-0 sm:p-0">
            {render(row, (changes) =>
              onChange(
                rows.map((r) => (r.id === row.id ? { ...r, ...changes } : r)),
              ),
            )}
            <button
              type="button"
              aria-label={`Remove ${noun} ${i + 1}`}
              onClick={() => onChange(rows.filter((r) => r.id !== row.id))}
              className="grid size-8 shrink-0 place-items-center self-end rounded-md text-app-muted hover:bg-white/[0.07] hover:text-app-text"
            >
              <Trash2 className="size-3.5" strokeWidth={2} />
            </button>
          </div>
          <FieldError>{errors[row.id]}</FieldError>
        </fieldset>
      ))}
      <div className="flex flex-wrap gap-2">{actions}</div>
    </div>
  );
}

function ReviewStep({
  form,
  volumes,
  update,
}: {
  form: Form;
  volumes: Volume[];
  update: (changes: Partial<Form>) => void;
}) {
  const [copied, setCopied] = useState(false);
  const command = dockerCommand(form);
  const isNew = (name: string) => !volumes.some((v) => v.name === name);
  const facts: [string, string[]][] = [
    ["Image", [form.image]],
    ["Name", [form.name.trim() || "Random name"]],
    [
      "Restart policy",
      RESTART_POLICIES.filter((p) => p.value === form.restart).map(
        (p) => p.label,
      ),
    ],
    [
      "Published",
      filledPorts(form).map(
        (p) => `${p.host.trim() || "random port"} → ${p.container.trim()}/tcp`,
      ),
    ],
    [
      "Mounts",
      filledMounts(form).map((m) => {
        const source = m.source.trim();
        const from =
          m.kind === "volume"
            ? `volume ${source}${isNew(source) ? " (new)" : ""}`
            : source;
        return `${from} → ${m.target.trim()}${m.readOnly ? " (read-only)" : ""}`;
      }),
    ],
    ["Variables", filledEnv(form).map((e) => `${e.name.trim()}=${e.value}`)],
    ["Network", [form.network || "Default bridge network"]],
    [
      "Limits",
      [
        form.cpus.trim() && `${form.cpus.trim()} CPUs`,
        form.memory.trim() && `${form.memory.trim()} MiB`,
      ].filter((limit) => limit !== ""),
    ],
  ];
  return (
    <div className="grid gap-3">
      <dl className="grid grid-cols-[7rem_minmax(0,1fr)] gap-x-4 gap-y-1.5 rounded-md border border-app-line px-3 py-2.5 text-[12.5px]">
        {facts.map(([term, values]) => (
          <div key={term} className="contents">
            <dt className="text-app-muted">{term}</dt>
            <dd className="min-w-0 text-app-text [overflow-wrap:anywhere]">
              {values.length === 0 ? (
                <span className="text-app-muted">None</span>
              ) : (
                values.map((value) => <p key={value}>{value}</p>)
              )}
            </dd>
          </div>
        ))}
      </dl>
      <section
        aria-label="Equivalent docker command"
        className="overflow-hidden rounded-md border border-app-line bg-app-side"
      >
        <div className="flex items-center justify-between border-b border-app-line py-1 pl-3 pr-1">
          <h6 className="text-[12.5px] font-medium text-app-text">
            Equivalent docker command
          </h6>
          <button
            type="button"
            onClick={() =>
              navigator.clipboard?.writeText(command).then(
                () => setCopied(true),
                () => setCopied(false),
              )
            }
            className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[12px] font-medium text-app-text/85 hover:bg-white/[0.07]"
          >
            {copied ? (
              <Check className="size-3.5" strokeWidth={2} />
            ) : (
              <Copy className="size-3.5" strokeWidth={2} />
            )}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <pre className="m-0 px-3 py-2.5 font-mono text-[12px] leading-[1.6] whitespace-pre-wrap text-app-text [overflow-wrap:anywhere]">
          {command}
        </pre>
      </section>
      <div className="flex items-center justify-between gap-4 rounded-md border border-app-line px-3 py-2.5 text-[12.5px] text-app-text">
        Start the container after creating it
        <Switch
          label="Start the container after creating it"
          checked={form.start}
          onChange={(start) => update({ start })}
        />
      </div>
    </div>
  );
}
