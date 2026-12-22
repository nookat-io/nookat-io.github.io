import { type ReactNode, useEffect, useId, useState } from "react";
import { Play, RefreshCw, RotateCw, Square } from "lucide-react";
import { cn } from "@/lib/cn";
import {
  type Container,
  type EngineState,
  type Image,
  type VmResources,
  engineStatus,
  needsForce,
} from "./model";
import { AppButton, SettingRow, StatusLabel, Switch, TextInput } from "./parts";

export type SettingsTab = "general" | "engine";

type Transition = "starting" | "restarting" | "stopping";

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <h4 id={id} className="text-[13.5px] font-semibold text-app-text">
        {title}
      </h4>
      {description && (
        <p className="mt-0.5 text-[12px] text-app-muted">{description}</p>
      )}
      <div className="mt-2.5">{children}</div>
    </section>
  );
}

function Group({ children }: { children: ReactNode }) {
  return (
    <div className="divide-y divide-app-line rounded-lg border border-app-line bg-white/[0.015]">
      {children}
    </div>
  );
}

function ToggleRow({
  label,
  description,
  initial = false,
}: {
  label: string;
  description: string;
  initial?: boolean;
}) {
  const [on, setOn] = useState(initial);
  return (
    <SettingRow label={label} description={description}>
      <Switch label={label} checked={on} onChange={setOn} />
    </SettingRow>
  );
}

function VersionRow({ version }: { version: string | null }) {
  const [check, setCheck] = useState<"never" | "running" | "done">("never");
  useEffect(() => {
    if (check !== "running") return;
    const timer = window.setTimeout(() => setCheck("done"), 900);
    return () => clearTimeout(timer);
  }, [check]);
  return (
    <SettingRow
      label={version ? `Nookat ${version}` : "Nookat"}
      description={
        check === "done"
          ? `Last checked ${new Date().toLocaleDateString()}`
          : "Not checked yet"
      }
    >
      <AppButton
        icon={RefreshCw}
        disabled={check === "running"}
        onClick={() => setCheck("running")}
      >
        {check === "running" ? "Checking..." : "Check Now"}
      </AppButton>
    </SettingRow>
  );
}

function General({ version }: { version: string | null }) {
  return (
    <>
      <Section title="Startup and tray">
        <Group>
          <ToggleRow
            label="Start Nookat on system boot"
            description="Automatically launch Nookat when your system starts"
          />
          <ToggleRow
            label="Close to tray"
            description="Keep Nookat running in the menu bar or system tray when the window is closed"
            initial
          />
        </Group>
      </Section>
      <Section title="Updates">
        <Group>
          <VersionRow version={version} />
          <ToggleRow
            label="Check for updates"
            description="Automatically check for new versions"
          />
          <ToggleRow
            label="Automatic updates"
            description="Automatically download and install updates"
          />
        </Group>
      </Section>
      <Section title="Privacy">
        <Group>
          <ToggleRow
            label="Send anonymous usage statistics"
            description="Anonymous data about which pages you use, to help improve Nookat"
          />
          <ToggleRow
            label="Crash reporting"
            description="Lets the Nookat team see errors and crashes, so they get fixed"
          />
        </Group>
      </Section>
    </>
  );
}

const SYSTEM: [string, string][] = [
  ["Engine version", "27.4.0"],
  ["API version", "1.47"],
  ["Storage driver", "overlay2"],
  ["Architecture", "aarch64"],
  ["Operating system", "Ubuntu 24.04.1 LTS"],
  ["Kernel version", "6.8.0-50-generic"],
];

const LIMITS = {
  cpus: { label: "CPU cores", min: 1, max: 12, about: "Up to 12 on this Mac" },
  memory: {
    label: "Memory (GB)",
    min: 2,
    max: 36,
    about: "Up to 36 GB on this Mac",
  },
  disk: {
    label: "Disk (GB)",
    min: 100,
    max: 1000,
    about: "Can grow from 100 GB, but not shrink",
  },
};

function Engine({
  containers,
  images,
  engine,
  vm,
  onEngine,
}: {
  containers: Container[];
  images: Image[];
  engine: EngineState;
  vm: VmResources;
  onEngine: (transition: Transition, vm?: VmResources) => void;
}) {
  const [draft, setDraft] = useState(vm);
  const running = engine === "running";
  const busy = !running && engine !== "stopped";
  const changed = (Object.keys(vm) as (keyof VmResources)[]).some(
    (key) => vm[key] !== draft[key],
  );
  const counts: [string, number, string][] = [
    [
      "Running",
      containers.filter((c) => c.state === "running").length,
      "bg-green",
    ],
    [
      "Paused",
      containers.filter((c) => c.state === "paused").length,
      "bg-amber",
    ],
    [
      "Stopped",
      containers.filter((c) => !needsForce(c)).length,
      "bg-app-faint",
    ],
    ["Images", images.length, ""],
  ];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-lg border border-app-line bg-white/[0.015] p-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h4 className="text-[13.5px] font-semibold text-app-text">
              Colima
            </h4>
            <StatusLabel status={engineStatus(engine)} />
          </div>
          <p className="mt-1 text-[12px] text-app-muted">
            {running ? (
              <>
                Nookat is connected through{" "}
                <code className="font-mono text-[11.5px] [overflow-wrap:anywhere]">
                  unix:///Users/you/.colima/default/docker.sock
                </code>
              </>
            ) : (
              `Nookat is not connected to an engine. Colima is ${engineStatus(engine).label.toLowerCase()}.`
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {running || engine === "restarting" || engine === "stopping" ? (
            <>
              <AppButton
                icon={RotateCw}
                disabled={busy}
                onClick={() => onEngine("restarting", draft)}
              >
                {engine === "restarting" ? "Restarting..." : "Restart Engine"}
              </AppButton>
              <AppButton
                icon={Square}
                disabled={busy}
                onClick={() => onEngine("stopping")}
              >
                {engine === "stopping" ? "Stopping..." : "Stop Engine"}
              </AppButton>
            </>
          ) : (
            <AppButton
              variant="primary"
              icon={Play}
              disabled={busy}
              onClick={() => onEngine("starting", draft)}
            >
              Start Engine
            </AppButton>
          )}
        </div>
      </div>

      {running && (
        <>
          <Section title="Containers">
            <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {counts.map(([label, value, dot]) => (
                <div
                  key={label}
                  className="flex flex-col-reverse rounded-lg border border-app-line bg-white/[0.015] px-3.5 py-2.5"
                >
                  <dt className="flex items-center gap-1.5 text-[12px] text-app-muted">
                    {dot && <span className={cn("size-2 rounded-full", dot)} />}
                    {label}
                  </dt>
                  <dd className="text-[18px] font-semibold tabular-nums text-app-text">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </Section>
          <Section title="System">
            <Group>
              <dl className="grid grid-cols-2 gap-x-5 gap-y-3 p-3.5 lg:grid-cols-4">
                {[
                  ...SYSTEM,
                  ["CPUs", String(vm.cpus)],
                  ["Memory", `${vm.memory} GB`],
                ].map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-[11.5px] text-app-muted">{label}</dt>
                    <dd className="truncate text-[12.5px] text-app-text">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            </Group>
          </Section>
        </>
      )}

      <Section
        title="VM resources"
        description={
          running
            ? 'Colima profile "default" is running. Changes apply when the engine restarts.'
            : 'Colima profile "default" is stopped. Changes apply when the engine starts.'
        }
      >
        <Group>
          {(["cpus", "memory", "disk"] as const).map((key) => {
            const { label, about, min, max } = LIMITS[key];
            return (
              <SettingRow key={key} label={label} description={about}>
                <TextInput
                  type="number"
                  aria-label={label}
                  min={min}
                  max={max}
                  disabled={busy}
                  className="w-20 text-right tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                  value={draft[key] || ""}
                  onChange={(e) =>
                    setDraft({ ...draft, [key]: e.target.valueAsNumber || 0 })
                  }
                  onBlur={() =>
                    setDraft({
                      ...draft,
                      [key]: Math.min(max, Math.max(min, draft[key])),
                    })
                  }
                />
              </SettingRow>
            );
          })}
          <SettingRow
            label="Architecture"
            description="Set when the profile was created"
          >
            <span className="text-[12.5px] text-app-muted">ARM64</span>
          </SettingRow>
          <SettingRow
            label="Propagate file changes (hot reload)"
            description="Lets file watchers in containers, such as Vite, webpack or nodemon, see edits made on your Mac. Bulk writes to mounted folders get about 20% slower."
          >
            <Switch
              label="Propagate file changes (hot reload)"
              checked={draft.inotify}
              disabled={busy}
              onChange={(inotify) => setDraft({ ...draft, inotify })}
            />
          </SettingRow>
        </Group>
        {running && changed && (
          <div className="mt-2.5 rounded-lg border border-blue/35 bg-blue/10 p-3.5 text-[12.5px]">
            <p className="font-medium text-app-text">
              Restart the engine to apply these changes
            </p>
            <p className="mt-1 text-[12px] text-app-muted">
              Restarting stops every running container. Containers with the
              always or unless-stopped restart policy start again with the
              engine.
            </p>
            <div className="mt-2.5">
              <AppButton
                icon={RotateCw}
                onClick={() => onEngine("restarting", draft)}
              >
                Restart Engine
              </AppButton>
            </div>
          </div>
        )}
      </Section>
    </>
  );
}

export function SettingsView({
  tab,
  onTab,
  version,
  ...engine
}: {
  tab: SettingsTab;
  onTab: (t: SettingsTab) => void;
  containers: Container[];
  images: Image[];
  engine: EngineState;
  vm: VmResources;
  version: string | null;
  onEngine: (transition: Transition, vm?: VmResources) => void;
}) {
  return (
    <div>
      <div className="border-b border-app-line px-4 pt-5 sm:px-5">
        <h3 className="text-[17px] font-semibold tracking-[-0.02em] text-app-text">
          Settings
        </h3>
        <div
          role="tablist"
          aria-label="Settings sections"
          className="mt-2 flex gap-5"
        >
          {(
            [
              ["general", "General"],
              ["engine", "Engine"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => onTab(id)}
              className={cn(
                "-mb-px h-9 border-b-2 text-[12.5px] font-medium transition-colors",
                tab === id
                  ? "border-blue text-app-text"
                  : "border-transparent text-app-muted hover:text-app-text",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div
        role="tabpanel"
        aria-label={tab === "general" ? "General" : "Engine"}
        className="grid gap-6 px-4 py-5 sm:px-5"
      >
        {tab === "general" ? (
          <General version={version} />
        ) : (
          <Engine {...engine} />
        )}
      </div>
    </div>
  );
}
