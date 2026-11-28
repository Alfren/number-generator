import { useEffect, useRef, useState } from "preact/hooks";
import {
  addGroup,
  closeDatabase,
  deleteDatabase,
  deleteRecord,
  getAllGroups,
  mutateGroup,
  openDatabase,
} from "./db";
import {
  GROUP_COUNT_MAX,
  GROUP_COUNT_MIN,
  GROUP_NAME_MAX,
  formatNumber,
  isRenderableGroup,
  normalizeGroup,
  normalizeName,
  pluralize,
  sortGroups,
} from "./groups";
import { shuffle } from "./random";

const THEME_KEY = "numberdraw:theme";
const SELECTED_KEY = "numberdraw:selected-group";
const TOAST_DURATION = 3200;
const QUICK_COUNTS = [10, 25, 50, 100];

const ICON_PATHS = {
  hash: ["M4 9h16", "M4 15h16", "M10 3 8 21", "M16 3l-2 18"],
  reset: ["M3 12a9 9 0 1 0 3-6.7", "M3 4v5h5"],
  plus: ["M12 5v14", "M5 12h14"],
  trash: [
    "M4 7h16",
    "M9 7V4h6v3",
    "M6 7l1 13h10l1-13",
    "M10 11v5",
    "M14 11v5",
  ],
  arrow: ["M5 12h14", "m13 6 6 6-6 6"],
  shuffle: [
    "M16 3h5v5",
    "M4 20 21 3",
    "M21 16v5h-5",
    "m15 15 6 6",
    "M4 4l5 5",
  ],
  alert: [
    "M12 9v4",
    "M12 17h.01",
    "M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z",
  ],
  grid: [
    "M4 4h6v6H4z",
    "M14 4h6v6h-6z",
    "M4 14h6v6H4z",
    "M17 14v6",
    "M14 17h6",
  ],
  chevron: ["m6 9 6 6 6-6"],
  close: ["M6 6l12 12", "M18 6 6 18"],
  sun: [
    "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z",
    "M12 2v2",
    "M12 20v2",
    "m4.9 4.9 1.4 1.4",
    "m17.7 17.7 1.4 1.4",
    "M2 12h2",
    "M20 12h2",
    "m4.9 19.1 1.4-1.4",
    "m17.7 6.3 1.4-1.4",
  ],
  moon: ["M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"],
};

function Icon({ name }) {
  return (
    <svg
      class="icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      {(ICON_PATHS[name] || []).map((path) => (
        <path key={path} d={path} />
      ))}
    </svg>
  );
}

function readStorage(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable (for example in strict privacy modes).
  }
}

function getInitialTheme() {
  const stored = readStorage(THEME_KEY);
  if (stored === "light" || stored === "dark") return stored;
  return window.matchMedia?.("(prefers-color-scheme: light)").matches
    ? "light"
    : "dark";
}

function Brand() {
  return (
    <a class="brand" href="./" aria-label="Number Draw home">
      <span class="brand-mark" aria-hidden="true">
        <Icon name="hash" />
      </span>
      <span>Number Draw</span>
    </a>
  );
}

function Header({
  theme,
  onToggleTheme,
  groupCount,
  onOpenDrawer,
  drawerOpen,
}) {
  return (
    <header class="site-header">
      <Brand />
      <div class="header-actions">
        <button
          class="icon-btn theme-toggle"
          type="button"
          aria-label={
            theme === "dark"
              ? "Switch to light theme"
              : "Switch to dark theme"
          }
          title={
            theme === "dark"
              ? "Switch to light theme"
              : "Switch to dark theme"
          }
          onClick={onToggleTheme}
        >
          <Icon name={theme === "dark" ? "sun" : "moon"} />
        </button>
        <button
          class="btn btn-secondary groups-button"
          type="button"
          aria-haspopup="dialog"
          aria-expanded={drawerOpen}
          onClick={onOpenDrawer}
        >
          <Icon name="grid" />
          Groups
          <span class="count-badge">{formatNumber(groupCount)}</span>
        </button>
      </div>
    </header>
  );
}

function DrawPanel({
  group,
  groupCount,
  loading,
  storageError,
  isPending,
  drawerOpen,
  onOpenDrawer,
  onReveal,
  onReset,
  onReload,
  actionRef,
}) {
  if (loading) {
    return (
      <section class="draw-panel draw-panel-state" aria-busy="true">
        <span class="state-mark" aria-hidden="true">
          <Icon name="grid" />
        </span>
        <h2>Loading groups…</h2>
        <p>Checking this browser's local storage.</p>
      </section>
    );
  }

  if (storageError) {
    return (
      <section class="draw-panel draw-panel-state is-error">
        <span class="state-mark" aria-hidden="true">
          <Icon name="alert" />
        </span>
        <h2>Local storage unavailable</h2>
        <p>{storageError}</p>
        <button class="btn btn-primary" type="button" onClick={onReload}>
          Reload page
        </button>
      </section>
    );
  }

  if (!group) {
    return (
      <section class="draw-panel draw-panel-empty">
        <span class="draw-kicker">Draw stage</span>
        <span class="draw-value is-empty">—</span>
        <h2>{groupCount > 0 ? "Choose a group" : "No groups yet"}</h2>
        <p>
          {groupCount > 0
            ? "Open the drawer and pick the group that should own the stage."
            : "Create your first group in the drawer, then come back here to draw."}
        </p>
        <button
          class="btn btn-primary draw-action"
          type="button"
          onClick={onOpenDrawer}
        >
          <Icon name={groupCount > 0 ? "grid" : "plus"} />
          {groupCount > 0 ? "Open groups" : "Create a group"}
        </button>
      </section>
    );
  }

  const total = group.count.length;
  const revealed = group.next;
  const complete = revealed >= total;
  const current = revealed > 0 ? group.count[revealed - 1] : null;
  const remaining = total - revealed;
  const percent = total === 0 ? 0 : Math.round((revealed / total) * 100);

  return (
    <section
      class={complete ? "draw-panel is-complete" : "draw-panel"}
      aria-labelledby="draw-title"
    >
      <h2 id="draw-title" class="sr-only">
        Number draw
      </h2>

      <div class="draw-top">
        <button
          class="group-switcher"
          type="button"
          aria-haspopup="dialog"
          aria-expanded={drawerOpen}
          onClick={onOpenDrawer}
        >
          <span class="group-switcher-label">Drawing from</span>
          <span class="group-switcher-name">
            {group.name}
            <Icon name="chevron" />
          </span>
        </button>
        <span class={complete ? "status-badge is-complete" : "status-badge"}>
          {complete ? "Complete" : "In progress"}
        </span>
      </div>

      <div class="draw-display">
        <span class="draw-kicker">
          {complete
            ? "Final number"
            : revealed > 0
              ? "Latest number"
              : "Ready to draw"}
        </span>
        <span
          key={current === null ? "empty" : current}
          class={current === null ? "draw-value is-empty" : "draw-value"}
        >
          {current === null ? "—" : String(current)}
        </span>
        <span class="draw-meta">
          {complete
            ? "All numbers revealed"
            : revealed === 0
              ? `${formatNumber(total)} numbers ready`
              : `${formatNumber(remaining)} ${pluralize(
                  remaining,
                  "number",
                )} left`}
        </span>
      </div>

      <div class="stage-progress">
        <progress
          class="progress"
          max={total}
          value={revealed}
          aria-label={`${group.name}: ${revealed} of ${total} numbers revealed`}
        />
        <div class="progress-meta">
          <span>
            {formatNumber(revealed)} of {formatNumber(total)} revealed
          </span>
          <span>{percent}%</span>
        </div>
      </div>

      <div class="stage-actions">
        <button
          ref={actionRef}
          class="btn btn-primary draw-action"
          type="button"
          data-action={complete ? "shuffle" : "next"}
          disabled={isPending}
          onClick={() => (complete ? onReset(group) : onReveal(group.name))}
        >
          <Icon name={complete ? "shuffle" : "arrow"} />
          {isPending
            ? "Drawing…"
            : complete
              ? "Shuffle & restart"
              : "Reveal next number"}
        </button>

        {!complete && revealed > 0 && (
          <button
            class="btn btn-ghost reset-action"
            type="button"
            data-action="reset"
            disabled={isPending}
            onClick={() => onReset(group)}
          >
            <Icon name="reset" />
            Reset group
          </button>
        )}
      </div>

      <section class="history" aria-label="Draw history">
        <div class="history-head">
          <span>Draw history</span>
          <span>
            {formatNumber(revealed)} / {formatNumber(total)}
          </span>
        </div>
        <div class="history-list">
          {revealed === 0 ? (
            <p class="history-empty">
              No numbers drawn yet. The first reveal starts the history.
            </p>
          ) : (
            group.count.slice(0, revealed).map((value, index) => (
              <span
                key={`${index}-${value}`}
                class={
                  index === revealed - 1
                    ? "history-chip is-latest"
                    : "history-chip"
                }
              >
                {value}
              </span>
            ))
          )}
        </div>
      </section>
    </section>
  );
}

function GroupDrawer({
  open,
  onClose,
  groups,
  selectedName,
  onSelect,
  onCreate,
  onDelete,
  onSystemReset,
  storageError,
  form,
}) {
  const drawerRef = useRef(null);

  useEffect(() => {
    const drawer = drawerRef.current;
    if (!drawer) return;

    if (open && !drawer.open) {
      drawer.showModal();
    } else if (!open && drawer.open) {
      drawer.close();
    }
  }, [open]);

  useEffect(() => {
    const drawer = drawerRef.current;
    if (!drawer) return undefined;

    const handleCancel = (event) => {
      event.preventDefault();
      onClose();
    };

    drawer.addEventListener("cancel", handleCancel);
    return () => drawer.removeEventListener("cancel", handleCancel);
  }, [onClose]);

  useEffect(() => {
    if (!open || groups.length > 0) return undefined;

    const timer = window.setTimeout(() => {
      form.nameRef.current?.focus();
    }, 80);

    return () => window.clearTimeout(timer);
  }, [open, groups.length, form.nameRef]);

  return (
    <dialog
      id="groupDrawer"
      ref={drawerRef}
      class="drawer"
      aria-labelledby="drawerTitle"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div class="drawer-inner">
        <div class="drawer-head">
          <div>
            <p class="section-kicker">Selection</p>
            <h2 id="drawerTitle">Groups</h2>
          </div>
          <button
            class="icon-btn"
            type="button"
            aria-label="Close groups drawer"
            title="Close groups drawer"
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
        </div>

        <p class="drawer-copy">
          Only the selected group is shown on the draw stage.
        </p>

        <div class="group-list">
          {groups.length === 0 ? (
            <p class="drawer-empty">
              No groups yet. Create one below to start drawing.
            </p>
          ) : (
            groups.map((group) => {
              const selected = group.name === selectedName;
              const total = group.count.length;

              return (
                <div
                  key={group.name}
                  class={
                    selected ? "group-row is-selected" : "group-row"
                  }
                >
                  <button
                    class="group-row-main"
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onSelect(group.name)}
                  >
                    <span class="group-row-name">{group.name}</span>
                    <span class="group-row-meta">
                      {formatNumber(group.next)} of {formatNumber(total)}{" "}
                      drawn
                    </span>
                    <progress
                      class="mini-progress"
                      max={total}
                      value={group.next}
                      aria-label={`${group.name}: ${group.next} of ${total} drawn`}
                    />
                  </button>
                  <button
                    class="icon-btn"
                    type="button"
                    aria-label={`Delete group ${group.name}`}
                    title={`Delete group ${group.name}`}
                    disabled={Boolean(storageError)}
                    onClick={() => onDelete(group)}
                  >
                    <Icon name="trash" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <details class="new-group" open={groups.length === 0}>
          <summary>
            <span>Create a new group</span>
            <span class="summary-note">Group setup</span>
          </summary>

          <form
            class="drawer-form"
            onSubmit={onCreate}
            noValidate
            aria-busy={form.creating ? "true" : undefined}
          >
            <div class="field">
              <label for="groupName">Group name</label>
              <input
                ref={form.nameRef}
                id="groupName"
                name="groupName"
                type="text"
                maxLength={GROUP_NAME_MAX}
                autoComplete="off"
                spellcheck={false}
                placeholder="e.g. Team standup"
                value={form.name}
                disabled={form.disabled}
                aria-invalid={form.errors.name ? "true" : undefined}
                aria-describedby="nameHint nameError"
                onInput={form.onNameInput}
                required
              />
              <p id="nameHint" class="hint">
                Up to 60 characters. Names must be unique.
              </p>
              <p
                id="nameError"
                class="field-error"
                role="alert"
                hidden={!form.errors.name}
              >
                {form.errors.name || ""}
              </p>
            </div>

            <div class="field">
              <label for="groupCount">How many numbers?</label>
              <div class="input-wrap">
                <input
                  ref={form.countRef}
                  id="groupCount"
                  name="groupCount"
                  type="number"
                  min={GROUP_COUNT_MIN}
                  max={GROUP_COUNT_MAX}
                  step="1"
                  inputMode="numeric"
                  placeholder="20"
                  value={form.count}
                  disabled={form.disabled}
                  aria-invalid={form.errors.count ? "true" : undefined}
                  aria-describedby="countHint countError"
                  onInput={form.onCountInput}
                  required
                />
                <span class="input-suffix" aria-hidden="true">
                  numbers
                </span>
              </div>
              <div class="quick-picks" aria-label="Quick count choices">
                {QUICK_COUNTS.map((value) => (
                  <button
                    key={value}
                    type="button"
                    class="chip"
                    data-count={value}
                    disabled={form.disabled || form.creating}
                    onClick={() => form.onQuickPick(String(value))}
                  >
                    {value}
                  </button>
                ))}
              </div>
              <p id="countHint" class="hint">
                Choose between 1 and 999.
              </p>
              <p
                id="countError"
                class="field-error"
                role="alert"
                hidden={!form.errors.count}
              >
                {form.errors.count || ""}
              </p>
            </div>

            <button
              id="createGroupBtn"
              class="btn btn-primary"
              type="submit"
              disabled={form.disabled || form.creating}
            >
              <Icon name="plus" />
              {form.creating ? "Creating…" : "Create group"}
            </button>
          </form>
        </details>

        <div class="drawer-footer">
          <button
            class="btn btn-ghost btn-sm"
            type="button"
            onClick={onSystemReset}
          >
            <Icon name="reset" />
            Reset all data
          </button>
          <span>Stored only in this browser.</span>
        </div>
      </div>
    </dialog>
  );
}

function Toast({ toast }) {
  return (
    <div
      class={toast ? "toast is-visible" : "toast"}
      data-tone={toast?.tone || "success"}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      {toast?.message || ""}
    </div>
  );
}

function ConfirmDialog({ request, onCancel, onConfirm }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (request && !dialog.open) {
      dialog.showModal();
    } else if (!request && dialog.open) {
      dialog.close();
    }
  }, [request]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    const handleCancel = (event) => {
      event.preventDefault();
      onCancel();
    };

    dialog.addEventListener("cancel", handleCancel);
    return () => dialog.removeEventListener("cancel", handleCancel);
  }, [onCancel]);

  return (
    <dialog
      id="confirmDialog"
      ref={dialogRef}
      class="dialog"
      aria-labelledby="confirmTitle"
      aria-describedby="confirmMessage"
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      {request && (
        <div class="dialog-card">
          <span class="dialog-icon" aria-hidden="true">
            <Icon name="alert" />
          </span>
          <h2 id="confirmTitle" class="dialog-title">
            {request.title}
          </h2>
          <p id="confirmMessage" class="dialog-message">
            {request.message}
          </p>
          <div class="dialog-actions">
            <button
              class="btn btn-secondary"
              type="button"
              onClick={onCancel}
            >
              Cancel
            </button>
            <button
              class={
                request.tone === "danger"
                  ? "btn btn-danger"
                  : "btn btn-primary"
              }
              type="button"
              onClick={onConfirm}
            >
              {request.confirmLabel}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}

function Footer() {
  return (
    <footer class="site-footer">
      <p>Local-first draws. No accounts, no network requests, no tracking.</p>
      <p class="footer-meta">Number Draw · IndexedDB</p>
    </footer>
  );
}

export function App() {
  const [groups, setGroups] = useState([]);
  const [selectedName, setSelectedName] = useState(null);
  const [loading, setLoading] = useState(true);
  const [storageError, setStorageError] = useState("");
  const [pending, setPending] = useState(new Set());
  const [toast, setToast] = useState(null);
  const [liveMessage, setLiveMessage] = useState("");
  const [confirm, setConfirm] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [focusDraw, setFocusDraw] = useState(false);
  const [theme, setTheme] = useState(getInitialTheme);

  const [name, setName] = useState("");
  const [count, setCount] = useState("");
  const [errors, setErrors] = useState({});
  const [creating, setCreating] = useState(false);

  const pendingRef = useRef(new Set());
  const creatingRef = useRef(false);
  const nameRef = useRef(null);
  const countRef = useRef(null);
  const actionRef = useRef(null);
  const announceTimer = useRef(null);

  const selectedGroup =
    groups.find((group) => group.name === selectedName) || null;

  function showToast(message, tone = "success") {
    setToast({ message, tone, key: Date.now() });
  }

  function announce(message) {
    window.clearTimeout(announceTimer.current);
    setLiveMessage("");
    announceTimer.current = window.setTimeout(() => {
      setLiveMessage(message);
    }, 40);
  }

  function markPending(groupName, isPending) {
    const next = new Set(pendingRef.current);
    if (isPending) next.add(groupName);
    else next.delete(groupName);
    pendingRef.current = next;
    setPending(next);
  }

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    writeStorage(THEME_KEY, theme);
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", theme === "light" ? "#f5f7fb" : "#060a12");
  }, [theme]);

  useEffect(() => {
    writeStorage(SELECTED_KEY, selectedName);
  }, [selectedName]);

  useEffect(() => {
    let cancelled = false;

    openDatabase()
      .then(getAllGroups)
      .then((rows) => {
        if (cancelled) return;

        const loaded = sortGroups(
          rows.filter(isRenderableGroup).map(normalizeGroup),
        );
        const stored = readStorage(SELECTED_KEY);
        const initial =
          loaded.find((group) => group.name === stored)?.name ||
          loaded[0]?.name ||
          null;

        setGroups(loaded);
        setSelectedName(initial);
        setLoading(false);
      })
      .catch((error) => {
        if (cancelled) return;
        console.error("Storage unavailable:", error);
        setStorageError(
          "Number Draw needs IndexedDB. Enable site data or try a normal browsing window, then reload the page.",
        );
        setLoading(false);
      });

    const handleVersionChange = () => {
      showToast(
        "Storage changed in another tab. Reload to continue.",
        "error",
      );
    };
    window.addEventListener("numberdraw:versionchange", handleVersionChange);

    return () => {
      cancelled = true;
      window.removeEventListener(
        "numberdraw:versionchange",
        handleVersionChange,
      );
      window.clearTimeout(announceTimer.current);
    };
  }, []);

  useEffect(() => {
    if (loading || storageError) return;
    if (groups.length === 0) {
      if (selectedName !== null) setSelectedName(null);
      return;
    }

    if (!groups.some((group) => group.name === selectedName)) {
      setSelectedName(groups[0].name);
    }
  }, [groups, loading, selectedName, storageError]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), TOAST_DURATION);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!focusDraw || drawerOpen) return undefined;

    const timer = window.setTimeout(() => {
      if (actionRef.current && !actionRef.current.disabled) {
        actionRef.current.focus();
      }
      setFocusDraw(false);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [focusDraw, drawerOpen, selectedGroup, pending]);

  function handleToggleTheme() {
    setTheme((current) => (current === "dark" ? "light" : "dark"));
  }

  function handleNameInput(event) {
    setName(event.currentTarget.value);
    if (errors.name) {
      setErrors((previous) => ({ ...previous, name: undefined }));
    }
  }

  function handleCountInput(event) {
    setCount(event.currentTarget.value);
    if (errors.count) {
      setErrors((previous) => ({ ...previous, count: undefined }));
    }
  }

  function handleQuickPick(value) {
    setCount(value);
    if (errors.count) {
      setErrors((previous) => ({ ...previous, count: undefined }));
    }
    countRef.current?.focus();
  }

  function handleOpenDrawer() {
    setDrawerOpen(true);
  }

  function handleSelect(nameValue) {
    setSelectedName(nameValue);
    setDrawerOpen(false);
    setFocusDraw(true);
  }

  async function handleCreate(event) {
    event.preventDefault();
    if (creatingRef.current) return;

    const normalized = normalizeName(name);
    const parsedCount = /^\d+$/.test(count.trim())
      ? Number(count)
      : Number.NaN;
    const nextErrors = {};

    if (!normalized) {
      nextErrors.name = "Enter a name for this group.";
    } else if (normalized.length > GROUP_NAME_MAX) {
      nextErrors.name = `Keep the name to ${GROUP_NAME_MAX} characters or fewer.`;
    }

    if (
      !Number.isInteger(parsedCount) ||
      parsedCount < GROUP_COUNT_MIN ||
      parsedCount > GROUP_COUNT_MAX
    ) {
      nextErrors.count = `Enter a whole number from ${GROUP_COUNT_MIN} to ${GROUP_COUNT_MAX}.`;
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      if (nextErrors.name) nameRef.current?.focus();
      else countRef.current?.focus();
      return;
    }

    creatingRef.current = true;
    setCreating(true);

    try {
      const existing = await getAllGroups();
      const duplicate = existing.some(
        (group) =>
          typeof group.name === "string" &&
          normalizeName(group.name).toLowerCase() ===
            normalized.toLowerCase(),
      );

      if (duplicate) {
        setErrors({ name: "A group with this name already exists." });
        nameRef.current?.focus();
        return;
      }

      const group = {
        name: normalized,
        count: shuffle(parsedCount),
        next: 0,
      };
      await addGroup(group);

      setName("");
      setCount("");
      setErrors({});
      setGroups((previous) =>
        sortGroups([
          ...previous.filter((item) => item.name !== group.name),
          normalizeGroup(group),
        ]),
      );
      setSelectedName(group.name);
      setDrawerOpen(false);
      setFocusDraw(true);
      showToast(
        `"${group.name}" created with ${formatNumber(parsedCount)} numbers.`,
      );
      announce(
        `Group ${group.name} created with ${formatNumber(parsedCount)} numbers.`,
      );
    } catch (error) {
      console.error("Could not create group:", error);
      if (error?.name === "ConstraintError") {
        setErrors({ name: "A group with this name already exists." });
        nameRef.current?.focus();
      } else {
        showToast("Couldn't create the group. Please try again.", "error");
      }
    } finally {
      creatingRef.current = false;
      setCreating(false);
    }
  }

  async function handleReveal(groupName) {
    if (pendingRef.current.has(groupName)) return;
    markPending(groupName, true);

    try {
      const updated = await mutateGroup(groupName, (group) =>
        group.next >= group.count.length
          ? null
          : { ...group, next: group.next + 1 },
      );

      if (!updated) {
        showToast(
          "That group is already complete. Shuffle it to start again.",
          "error",
        );
        return;
      }

      const normalized = normalizeGroup(updated);
      setGroups((previous) =>
        previous.map((group) =>
          group.name === normalized.name ? normalized : group,
        ),
      );

      const value = normalized.count[normalized.next - 1];
      const remaining = normalized.count.length - normalized.next;
      announce(
        `Group ${normalized.name}: number ${value} revealed. ${
          remaining === 0
            ? "All numbers are now revealed."
            : `${formatNumber(remaining)} ${pluralize(
                remaining,
                "number",
              )} remaining.`
        }`,
      );

      if (remaining === 0) {
        showToast(`"${normalized.name}" is complete.`);
      }
    } catch (error) {
      console.error("Could not reveal next number:", error);
      showToast(
        "Couldn't reveal the next number. Please try again.",
        "error",
      );
    } finally {
      markPending(groupName, false);
    }
  }

  async function handleReset(groupName) {
    if (pendingRef.current.has(groupName)) return;
    markPending(groupName, true);

    try {
      const updated = await mutateGroup(groupName, (group) => ({
        ...group,
        count: shuffle(group.count.length),
        next: 0,
      }));

      if (!updated) {
        showToast("That group no longer exists.", "error");
        return;
      }

      const normalized = normalizeGroup(updated);
      setGroups((previous) =>
        previous.map((group) =>
          group.name === normalized.name ? normalized : group,
        ),
      );
      setFocusDraw(true);
      showToast(`"${normalized.name}" shuffled and ready for a new draw.`);
      announce(`Group ${normalized.name} was shuffled. All draws reset.`);
    } catch (error) {
      console.error("Could not reset group:", error);
      showToast("Couldn't reset the group. Please try again.", "error");
    } finally {
      markPending(groupName, false);
    }
  }

  function requestReset(group) {
    if (group.next === 0 || group.next >= group.count.length) {
      handleReset(group.name);
      return;
    }

    setConfirm({
      title: "Reset this group?",
      message: `"${group.name}" will be shuffled again and its ${formatNumber(
        group.next,
      )} revealed ${pluralize(group.next, "number")} will be hidden.`,
      confirmLabel: "Reset group",
      tone: "primary",
      onConfirm: () => handleReset(group.name),
    });
  }

  async function handleDelete(group) {
    if (pendingRef.current.has(group.name)) return;
    markPending(group.name, true);

    try {
      await deleteRecord(group.name);
      const remaining = groups.filter((item) => item.name !== group.name);
      setGroups(remaining);
      showToast(`"${group.name}" deleted.`);
      announce(`Group ${group.name} deleted.`);
      setFocusDraw(true);
    } catch (error) {
      console.error("Could not delete group:", error);
      showToast("Couldn't delete the group. Please try again.", "error");
    } finally {
      markPending(group.name, false);
    }
  }

  function requestDelete(group) {
    const progressText =
      group.next > 0
        ? ` It has ${formatNumber(group.next)} revealed ${pluralize(
            group.next,
            "number",
          )}.`
        : "";

    setDrawerOpen(false);
    setConfirm({
      title: "Delete this group?",
      message: `"${group.name}" will be permanently removed.${progressText} This can't be undone.`,
      confirmLabel: "Delete group",
      tone: "danger",
      onConfirm: () => handleDelete(group),
    });
  }

  async function handleSystemReset() {
    try {
      await closeDatabase();
      await deleteDatabase();
      window.location.reload();
    } catch (error) {
      console.error("Could not reset storage:", error);
      showToast(
        error.message ||
          "Couldn't reset storage. Close other Number Draw tabs and try again.",
        "error",
      );
    }
  }

  function requestSystemReset() {
    setDrawerOpen(false);
    setConfirm({
      title: "Reset everything?",
      message:
        "Every group and all revealed numbers will be permanently removed from this browser. This can't be undone.",
      confirmLabel: "Reset all data",
      tone: "danger",
      onConfirm: handleSystemReset,
    });
  }

  function handleConfirm() {
    const action = confirm?.onConfirm;
    setConfirm(null);
    if (!action) return;

    Promise.resolve()
      .then(action)
      .catch((error) => {
        console.error(error);
        showToast("That action failed. Please try again.", "error");
      });
  }

  const form = {
    name,
    count,
    errors,
    creating,
    disabled: Boolean(storageError),
    nameRef,
    countRef,
    onNameInput: handleNameInput,
    onCountInput: handleCountInput,
    onQuickPick: handleQuickPick,
  };

  return (
    <>
      <a class="skip-link" href="#main-content">
        Skip to content
      </a>
      <div class="ambient" aria-hidden="true" />

      <Header
        theme={theme}
        onToggleTheme={handleToggleTheme}
        groupCount={groups.length}
        onOpenDrawer={handleOpenDrawer}
        drawerOpen={drawerOpen}
      />

      <main id="main-content" class="shell">
        <h1 class="sr-only">Number Draw</h1>
        <DrawPanel
          group={selectedGroup}
          groupCount={groups.length}
          loading={loading}
          storageError={storageError}
          isPending={
            selectedGroup ? pending.has(selectedGroup.name) : false
          }
          drawerOpen={drawerOpen}
          onOpenDrawer={handleOpenDrawer}
          onReveal={handleReveal}
          onReset={requestReset}
          onReload={() => window.location.reload()}
          actionRef={actionRef}
        />
      </main>

      <Footer />
      <Toast toast={toast} />
      <p class="sr-only" aria-live="polite" aria-atomic="true">
        {liveMessage}
      </p>

      <GroupDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        groups={groups}
        selectedName={selectedName}
        onSelect={handleSelect}
        onCreate={handleCreate}
        onDelete={requestDelete}
        onSystemReset={requestSystemReset}
        storageError={storageError}
        form={form}
      />

      <ConfirmDialog
        request={confirm}
        onCancel={() => setConfirm(null)}
        onConfirm={handleConfirm}
      />
    </>
  );
}
