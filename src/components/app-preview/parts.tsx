import {
  type ComponentProps,
  type FormEvent,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Check, Ellipsis, Minus, Search, X } from "lucide-react";
import { cn } from "@/lib/cn";
import type { Status, Tone } from "./model";

export const th =
  "h-9 px-3 text-left text-[11.5px] font-medium text-app-faint first:pl-4 last:pr-4 sm:first:pl-5 sm:last:pr-5";
export const td =
  "h-12 px-3 text-[12.5px] text-app-muted first:pl-4 last:pr-4 sm:first:pl-5 sm:last:pr-5";
export const mono = "font-mono text-[11.5px] tabular-nums";

/** " - 5 containers found", or nothing when the list is empty. */
export const countNote = (count: number, noun: string) =>
  count === 0 ? "" : ` - ${count} ${noun}${count === 1 ? "" : "s"} found`;

export const emptyTitle = (title: string, query: string) =>
  query.trim() ? `${title} match "${query.trim()}"` : title;

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 px-4 pt-5 sm:px-5">
      <div className="min-w-0">
        <h3 className="text-[17px] font-semibold tracking-[-0.02em] text-app-text">
          {title}
        </h3>
        <p className="mt-0.5 text-[12.5px] text-app-muted">{subtitle}</p>
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-1.5">{actions}</div>
      )}
    </div>
  );
}

export function AppButton({
  children,
  onClick,
  variant = "ghost",
  icon: Icon,
  disabled,
  type = "button",
  autoFocus,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "ghost" | "danger";
  icon?: typeof Search;
  disabled?: boolean;
  type?: "button" | "submit";
  /** Takes the focus when the dialog it sits in opens. */
  autoFocus?: boolean;
}) {
  return (
    <button
      type={type}
      data-autofocus={autoFocus || undefined}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[12.5px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
        variant === "primary" &&
          "bg-blue-strong text-white hover:bg-blue-strong-hover",
        variant === "ghost" &&
          "border border-app-line text-app-text/85 hover:border-white/20 hover:bg-white/[0.05]",
        variant === "danger" &&
          "border border-[#5a2a24] text-app-danger hover:bg-[#3a1c18]",
      )}
    >
      {Icon && <Icon className="size-3.5" strokeWidth={2} />}
      {children}
    </button>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex rounded-lg border border-app-line bg-app-side p-0.5"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "h-7 rounded-md px-2.5 text-[12px] font-medium transition-colors",
            o.value === value
              ? "bg-app-raise text-app-text shadow-[0_1px_2px_rgba(0,0,0,0.4)]"
              : "text-app-muted hover:text-app-text",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function SearchField({
  value,
  onChange,
  placeholder,
  wide,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  wide?: boolean;
}) {
  return (
    <label className={cn("relative block w-full", !wide && "sm:w-56")}>
      <span className="sr-only">{placeholder}</span>
      <Search
        className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-app-faint"
        strokeWidth={2}
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && value) {
            e.stopPropagation();
            onChange("");
          }
        }}
        placeholder={placeholder}
        className="h-8 w-full rounded-md border border-app-line bg-app-side pl-8 pr-7 text-[12.5px] text-app-text caret-blue outline-none transition-[border-color,box-shadow] placeholder:text-app-faint focus-visible:border-blue/70 focus-visible:shadow-[0_0_0_3px_rgba(20,148,242,0.18)] [&::-webkit-search-cancel-button]:appearance-none"
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange("")}
          className="absolute right-1 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded text-app-faint hover:bg-white/[0.07] hover:text-app-text"
        >
          <X className="size-3.5" strokeWidth={2} />
        </button>
      )}
    </label>
  );
}

export function Controls({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5 px-4 pb-3 pt-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      {children}
    </div>
  );
}

export function Checkbox({
  checked,
  indeterminate,
  onChange,
  label,
}: {
  checked: boolean;
  indeterminate?: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = Boolean(indeterminate);
  }, [indeterminate]);
  return (
    <span className="relative inline-grid size-3.5 shrink-0 place-items-center align-middle">
      <input
        ref={ref}
        type="checkbox"
        aria-label={label}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer absolute inset-0 m-0 cursor-pointer appearance-none rounded-[4px] border border-white/20 bg-app-raise transition-colors hover:border-white/35 checked:border-blue checked:bg-blue indeterminate:border-blue indeterminate:bg-blue"
      />
      <Check
        aria-hidden="true"
        className="pointer-events-none col-start-1 row-start-1 size-2.5 text-white opacity-0 peer-checked:opacity-100"
        strokeWidth={3.5}
      />
      <Minus
        aria-hidden="true"
        className="pointer-events-none col-start-1 row-start-1 size-2.5 text-white opacity-0 peer-indeterminate:opacity-100"
        strokeWidth={3.5}
      />
    </span>
  );
}

const DOT: Record<Tone, string> = {
  running: "bg-green",
  paused: "bg-amber",
  stopped: "bg-app-faint",
  transitioning: "bg-blue animate-pulse",
};

export function StatusLabel({ status }: { status: Status }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 whitespace-nowrap text-[12.5px] text-app-text">
      <span aria-hidden="true" className="flex shrink-0 gap-0.5">
        <span className={cn("size-2 rounded-full", DOT[status.tone])} />
        {status.mixedWith && (
          <span className={cn("size-2 rounded-full", DOT[status.mixedWith])} />
        )}
      </span>
      <span className="truncate">{status.label}</span>
    </span>
  );
}

export function Tag({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "blue" | "muted";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[11.5px] font-medium ring-1 ring-inset",
        tone === "blue" && "bg-blue/15 text-blue-light ring-blue/35",
        tone === "neutral" && "bg-white/[0.05] text-app-text/80 ring-white/12",
        tone === "muted" && "text-app-muted ring-white/10",
      )}
    >
      {children}
    </span>
  );
}

export type MenuItem = {
  label: string;
  onSelect: () => void;
  danger?: boolean;
  icon?: typeof Search;
  /** Why the action is unavailable. The item is disabled and shows the reason. */
  blocked?: string;
};

/** Row "..." menu. Positioned fixed so table scrolling and the window's rounded clip never cut it off. */
export function RowMenu({
  items,
  label,
}: {
  items: MenuItem[];
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();
  const height =
    items.reduce((sum, item) => sum + (item.blocked ? 56 : 34), 0) + 10;

  useLayoutEffect(() => {
    if (!open || !button.current) return;
    const r = button.current.getBoundingClientRect();
    // Keep the menu inside the preview window, like a native menu inside its app.
    const frame = button.current
      .closest("[data-app-window]")
      ?.getBoundingClientRect();
    const floor = Math.min(window.innerHeight, frame?.bottom ?? Infinity) - 8;
    const ceiling = Math.max(0, frame?.top ?? 0) + 8;
    const below =
      r.bottom + 6 + height <= floor || r.top - 6 - height < ceiling;
    setPos({
      top: below ? r.bottom + 6 : r.top - 6 - height,
      left: Math.max(8, r.right - 188),
    });
  }, [open, height]);

  useEffect(() => {
    if (open && pos)
      menu.current
        ?.querySelector<HTMLButtonElement>("button:not(:disabled)")
        ?.focus({ preventScroll: true });
  }, [open, pos]);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onPointer = (e: PointerEvent) => {
      if (
        !menu.current?.contains(e.target as Node) &&
        !button.current?.contains(e.target as Node)
      )
        close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        close();
        button.current?.focus();
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const els = Array.from(
          menu.current?.querySelectorAll<HTMLButtonElement>(
            "button:not(:disabled)",
          ) ?? [],
        );
        const i = els.findIndex((el) => el === document.activeElement);
        const next = e.key === "ArrowDown" ? i + 1 : i - 1;
        els[(next + els.length) % els.length]?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, { passive: true, capture: true });
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, { capture: true });
      window.removeEventListener("resize", close);
    };
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "grid size-7 place-items-center rounded-md text-app-muted transition-colors hover:bg-white/[0.07] hover:text-app-text",
          open && "bg-white/[0.07] text-app-text",
        )}
      >
        <Ellipsis className="size-4" strokeWidth={2} />
      </button>
      {open && pos && (
        <div
          ref={menu}
          id={id}
          role="menu"
          aria-label={label}
          style={{ top: pos.top, left: pos.left }}
          className="fixed z-50 w-[188px] rounded-lg border border-app-line bg-app-raise p-1 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.7)]"
        >
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                disabled={Boolean(item.blocked)}
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
                className={cn(
                  "grid min-h-8 w-full grid-cols-[auto_1fr] items-center gap-x-2.5 rounded-md px-2.5 text-left text-[12.5px] outline-none transition-colors focus-visible:bg-white/[0.08] disabled:pointer-events-none",
                  item.danger
                    ? "text-app-danger hover:bg-[#3a1c18] focus-visible:bg-[#3a1c18]"
                    : "text-app-text/90 hover:bg-white/[0.07]",
                )}
              >
                {Icon && (
                  <Icon
                    className={cn(
                      "size-3.5",
                      item.blocked ? "opacity-40" : "opacity-80",
                    )}
                    strokeWidth={2}
                  />
                )}
                <span className={cn(item.blocked && "opacity-50")}>
                  {item.label}
                </span>
                {item.blocked && (
                  <span className="col-start-2 pb-1.5 text-[11.5px] text-app-muted">
                    {item.blocked}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

/** An in-app dialog that covers the preview's content area, like the app's own modals. */
export function Sheet({
  title,
  description,
  onClose,
  onSubmit,
  footer,
  size = "md",
  children,
}: {
  title: string;
  description?: ReactNode;
  onClose: () => void;
  onSubmit?: () => void;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  children: ReactNode;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const titleId = useId();
  const close = useEffectEvent(onClose);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const dialog = ref.current;
    // Without a control to start from, the dialog itself takes the focus.
    (dialog?.querySelector<HTMLElement>("[data-autofocus]") ?? dialog)?.focus({
      preventScroll: true,
    });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus?.({ preventScroll: true });
    };
  }, []);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit?.();
  };
  return (
    <div className="absolute inset-0 z-20 flex items-start justify-center bg-black/60 p-3 backdrop-blur-[2px] sm:p-5">
      <form
        ref={ref}
        noValidate
        onSubmit={submit}
        role="dialog"
        tabIndex={-1}
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          "my-auto flex max-h-full w-full flex-col overflow-hidden rounded-xl outline-none border border-app-line bg-app shadow-[0_30px_60px_-20px_rgba(0,0,0,0.8)]",
          size === "sm" && "max-w-[480px]",
          size === "md" && "max-w-[640px]",
          size === "lg" && "h-full max-w-[800px]",
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-app-line px-4 py-3">
          <div className="min-w-0 pt-1">
            <h4
              id={titleId}
              className="text-[13.5px] font-semibold text-app-text [overflow-wrap:anywhere]"
            >
              {title}
            </h4>
            {description && (
              <p className="mt-1 text-[12px] leading-relaxed text-app-muted">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="grid size-7 shrink-0 place-items-center rounded-md text-app-muted hover:bg-white/[0.07] hover:text-app-text"
          >
            <X className="size-4" strokeWidth={2} />
          </button>
        </div>
        <div className="scroll-dark min-h-0 flex-1 overflow-auto">
          {children}
        </div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-app-line px-4 py-3">
            {footer}
          </div>
        )}
      </form>
    </div>
  );
}

export type ListedItem = { name: string; note?: string; detail?: string };

function ItemList({ label, items }: { label: string; items: ListedItem[] }) {
  return (
    <ul
      aria-label={label}
      className="scroll-dark max-h-36 overflow-y-auto rounded-md bg-app-raise py-1 text-[12px]"
    >
      {items.map((item) => (
        <li key={item.name} className="px-3 py-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 break-all font-mono text-app-text">
              {item.name}
            </span>
            {item.note && (
              <span className="shrink-0 text-[11.5px] text-app-muted">
                {item.note}
              </span>
            )}
          </div>
          {item.detail && (
            <p className="mt-0.5 text-[11.5px] text-app-muted">{item.detail}</p>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Asks before something is deleted for good, and names everything it deletes. */
export function ConfirmSheet({
  title,
  consequence,
  itemsLabel,
  items,
  emptyMessage,
  kept,
  phrase,
  confirmText,
  onConfirm,
  onClose,
  children,
}: {
  title: string;
  consequence: string;
  itemsLabel: string;
  items: ListedItem[];
  emptyMessage?: string;
  kept?: { heading?: string; items: ListedItem[] };
  /** Has to be typed before the button works. */
  phrase?: string;
  confirmText: string;
  onConfirm: () => void;
  onClose: () => void;
  children?: ReactNode;
}) {
  const [typed, setTyped] = useState("");
  const asksPhrase = phrase !== undefined && items.length > 0;
  const ready = items.length > 0 && (!asksPhrase || typed.trim() === phrase);
  return (
    <Sheet
      size="sm"
      title={title}
      description={consequence}
      onClose={onClose}
      onSubmit={() => {
        if (!ready) return;
        onConfirm();
        onClose();
      }}
      footer={
        <>
          <AppButton onClick={onClose} autoFocus={!asksPhrase}>
            Cancel
          </AppButton>
          <AppButton type="submit" variant="danger" disabled={!ready}>
            {confirmText}
          </AppButton>
        </>
      }
    >
      <div className="grid gap-3 p-4">
        {children}
        {items.length > 0 && <ItemList label={itemsLabel} items={items} />}
        {items.length === 0 && emptyMessage && (
          <p className="rounded-md bg-app-raise px-3 py-2 text-[12.5px] text-app-text">
            {emptyMessage}
          </p>
        )}
        {kept && kept.items.length > 0 && (
          <div className="grid gap-1.5">
            {kept.heading && (
              <p className="text-[12.5px] font-medium text-app-text">
                {kept.heading}
              </p>
            )}
            <ItemList label="In use" items={kept.items} />
          </div>
        )}
        {asksPhrase && (
          <label className="grid gap-1.5 text-[12.5px] text-app-text">
            <span>
              Type{" "}
              <span className="break-all rounded bg-app-raise px-1 font-mono font-medium">
                {phrase}
              </span>{" "}
              to confirm
            </span>
            <TextInput
              data-autofocus
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
            />
          </label>
        )}
      </div>
    </Sheet>
  );
}

const control =
  "h-8 w-full min-w-0 rounded-md border border-app-line bg-app-side px-2.5 text-[12.5px] text-app-text caret-blue outline-none transition-[border-color,box-shadow] placeholder:text-app-faint focus-visible:border-blue/70 focus-visible:shadow-[0_0_0_3px_rgba(20,148,242,0.18)] disabled:opacity-50 aria-invalid:border-[#a8493c]";

export function TextInput({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      autoComplete="off"
      spellCheck={false}
      className={cn(control, className)}
      {...props}
    />
  );
}

export function SelectInput({ className, ...props }: ComponentProps<"select">) {
  return <select className={cn(control, "pr-1", className)} {...props} />;
}

export function FieldError({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p className="text-[11.5px] text-app-danger">{children}</p>;
}

/** A labelled control with a hint that gives way to the error. */
export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid content-start gap-1.5">
      <label className="grid gap-1.5 text-[12.5px] font-medium text-app-text">
        {label}
        {children}
      </label>
      <FieldError>{error}</FieldError>
      {hint && !error && <p className="text-[11.5px] text-app-muted">{hint}</p>}
    </div>
  );
}

export function Switch({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-5 w-9 shrink-0 rounded-full transition-colors disabled:opacity-40",
        checked ? "bg-blue-strong" : "bg-white/20",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 size-4 rounded-full bg-app shadow transition-[left] duration-200",
          checked ? "left-[18px]" : "left-0.5",
        )}
      />
    </button>
  );
}

/** A settings row: what it is on the left, its control on the right. */
export function SettingRow({
  label,
  description,
  children,
}: {
  label: string;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
      <div className="min-w-0">
        <p className="text-[12.5px] font-medium text-app-text">{label}</p>
        {description && (
          <p className="mt-0.5 text-[12px] text-app-muted">{description}</p>
        )}
      </div>
      {children && (
        <div className="flex shrink-0 items-center gap-2">{children}</div>
      )}
    </div>
  );
}

export function EmptyRow({
  colSpan,
  children,
}: {
  colSpan: number;
  children: ReactNode;
}) {
  return (
    <tr>
      <td
        colSpan={colSpan}
        className="h-28 px-5 text-center text-[12.5px] text-app-muted"
      >
        {children}
      </td>
    </tr>
  );
}
