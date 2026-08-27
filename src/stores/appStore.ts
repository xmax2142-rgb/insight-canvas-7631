import { create } from "zustand";
import { mockRemediationItems, type RemediationItem, type RemediationStatus, type RemediationPriority } from "@/lib/mockData";
import { mockEvents } from "@/data/mockEvents";
import type { CalendarEvent } from "@/types/calendar";
import type { Violation, ActionTaken } from "@/types/violation";
import type { ComplianceSystem, Subcategory } from "@/types/compliance";
import { mockComplianceSystems } from "@/data/mockComplianceSystems";
import { DEFAULT_EMAIL_SETTINGS, type EmailSettings } from "@/lib/emailTemplates";

// --- Local SQLite-backed persistence (served by the Vite dev server under /api) ---
// Store mutations stay synchronous (set() + return value) so no consuming component
// needs to change; each mutation additionally fires a background request to persist
// the change, and hydrate() (called once on app mount) pulls the real state back in.
const API_BASE = "/api";

async function apiList<T>(resource: string): Promise<T[]> {
  const res = await fetch(`${API_BASE}/${resource}`);
  if (!res.ok) throw new Error(`GET ${resource} failed: ${res.status}`);
  return res.json();
}
function apiCreate(resource: string, item: unknown) {
  fetch(`${API_BASE}/${resource}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(item),
  }).catch((e) => console.error(`[persist] create ${resource} failed`, e));
}
function apiUpdate(resource: string, id: string, item: unknown) {
  fetch(`${API_BASE}/${resource}/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(item),
  }).catch((e) => console.error(`[persist] update ${resource} failed`, e));
}
function apiDelete(resource: string, id: string) {
  fetch(`${API_BASE}/${resource}/${id}`, { method: "DELETE" }).catch((e) =>
    console.error(`[persist] delete ${resource} failed`, e),
  );
}
async function apiGetEmailSettings(): Promise<EmailSettings> {
  const res = await fetch(`${API_BASE}/email-settings`);
  if (!res.ok) throw new Error(`GET email-settings failed: ${res.status}`);
  const data = await res.json();
  return data && Object.keys(data).length ? { ...DEFAULT_EMAIL_SETTINGS, ...data } : DEFAULT_EMAIL_SETTINGS;
}
function persistEmailSettings(s: EmailSettings) {
  fetch(`${API_BASE}/email-settings`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(s),
  }).catch((e) => console.error("[persist] email settings failed", e));
}

function nextViolationNumber(v: Violation[]) {
  return v.length === 0 ? 1 : Math.max(...v.map((x) => x.number)) + 1;
}

export interface Note { id: string; title: string; content: string; date: Date; createdAt: Date; }
export type TaskPriority = "high" | "medium" | "low";
export interface Task { id: string; title: string; completed: boolean; priority: TaskPriority; dueDate: Date | null; createdAt: Date; }

export const initialNotes: Note[] = [
  { id: "n1", title: "Security Audit Findings", content: "Key findings from the Q1 security audit.", date: new Date(2026, 0, 15), createdAt: new Date(2026, 0, 15, 10, 30) },
  { id: "n2", title: "Compliance Meeting Notes", content: "Discussion about GDPR requirements.", date: new Date(2026, 0, 20), createdAt: new Date(2026, 0, 20, 14, 0) },
];
export const initialTasks: Task[] = [
  { id: "t1", title: "Review security audit report", completed: false, priority: "high", dueDate: new Date(2026, 0, 20), createdAt: new Date(2026, 0, 10) },
  { id: "t2", title: "Update firewall rules", completed: true, priority: "high", dueDate: new Date(2026, 0, 15), createdAt: new Date(2026, 0, 5) },
  { id: "t3", title: "Schedule compliance training", completed: false, priority: "medium", dueDate: new Date(2026, 1, 1), createdAt: new Date(2026, 0, 12) },
];

interface AppState {
  // Remediation
  remediationItems: RemediationItem[];
  addRemediationItem: (item: Partial<RemediationItem> & { title: string; priority: RemediationPriority }) => RemediationItem;
  updateRemediationItem: (id: string, patch: Partial<RemediationItem>) => RemediationItem | null;
  deleteRemediationItem: (id: string) => boolean;

  // Events
  events: CalendarEvent[];
  setEvents: (events: CalendarEvent[]) => void;
  addEvent: (e: Partial<CalendarEvent> & { title: string; startDate: Date; endDate: Date }) => CalendarEvent;
  updateEvent: (id: string, patch: Partial<CalendarEvent>) => CalendarEvent | null;
  deleteEvent: (id: string) => boolean;

  // Notes
  notes: Note[];
  setNotes: (n: Note[]) => void;
  addNote: (n: { title: string; content?: string }) => Note;
  updateNote: (id: string, patch: Partial<Note>) => Note | null;
  deleteNote: (id: string) => boolean;

  // Tasks
  tasks: Task[];
  setTasks: (t: Task[]) => void;
  addTask: (t: { title: string; priority?: TaskPriority; dueDate?: Date | null }) => Task;
  toggleTask: (id: string) => Task | null;
  deleteTask: (id: string) => boolean;

  // Violations (persisted to localStorage)
  violations: Violation[];
  addViolation: (data: Omit<Violation, "id" | "number" | "createdAt" | "updatedAt">) => Violation;
  updateViolation: (id: string, data: Partial<Omit<Violation, "id" | "number" | "createdAt">>) => Violation | null;
  deleteViolation: (id: string) => boolean;

  // Email templates / settings (persisted to localStorage)
  emailSettings: EmailSettings;
  setEmailSettings: (patch: Partial<EmailSettings>) => void;
  resetEmailSettings: () => void;

  // Compliance systems
  complianceSystems: ComplianceSystem[];
  addComplianceSystem: (data: Omit<ComplianceSystem, "id" | "subcategories"> & { subcategories?: Subcategory[] }) => ComplianceSystem;
  updateComplianceSystem: (id: string, patch: Partial<Omit<ComplianceSystem, "id">>) => ComplianceSystem | null;
  deleteComplianceSystem: (id: string) => boolean;
  addSubcategory: (systemId: string, sub: Omit<Subcategory, "id">) => Subcategory | null;
  updateSubcategory: (systemId: string, subId: string, patch: Partial<Omit<Subcategory, "id">>) => Subcategory | null;
  deleteSubcategory: (systemId: string, subId: string) => boolean;

  // Local SQLite hydration — call once on app mount to load real persisted data
  hydrated: boolean;
  hydrate: () => Promise<void>;
}

const nextRemId = (items: RemediationItem[]) => {
  const max = items
    .map((i) => parseInt(i.id.replace("REM-", ""), 10))
    .filter((n) => !isNaN(n))
    .reduce((a, b) => Math.max(a, b), 0);
  return `REM-${String(max + 1).padStart(3, "0")}`;
};

export const useAppStore = create<AppState>((set, get) => ({
  remediationItems: mockRemediationItems,
  addRemediationItem: (input) => {
    const item: RemediationItem = {
      id: nextRemId(get().remediationItems),
      findingId: input.findingId ?? `FIND-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`,
      title: input.title,
      description: input.description ?? "",
      priority: input.priority,
      status: input.status ?? "open",
      assignedTo: input.assignedTo ?? "3",
      assignedToName: input.assignedToName ?? "Unassigned",
      createdDate: input.createdDate ?? new Date().toISOString().slice(0, 10),
      dueDate: input.dueDate ?? new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
      closedDate: input.closedDate,
      category: input.category ?? "General",
      affectedSystems: input.affectedSystems ?? [],
      comments: input.comments ?? [],
      attachments: input.attachments ?? [],
    };
    set({ remediationItems: [item, ...get().remediationItems] });
    apiCreate("remediation-items", item);
    return item;
  },
  updateRemediationItem: (id, patch) => {
    const existing = get().remediationItems.find((i) => i.id === id);
    if (!existing) return null;
    const updated = { ...existing, ...patch };
    if (patch.status === "closed" && !existing.closedDate) updated.closedDate = new Date().toISOString().slice(0, 10);
    set({ remediationItems: get().remediationItems.map((i) => (i.id === id ? updated : i)) });
    apiUpdate("remediation-items", id, updated);
    return updated;
  },
  deleteRemediationItem: (id) => {
    const before = get().remediationItems.length;
    set({ remediationItems: get().remediationItems.filter((i) => i.id !== id) });
    const deleted = get().remediationItems.length < before;
    if (deleted) apiDelete("remediation-items", id);
    return deleted;
  },

  events: mockEvents,
  setEvents: (events) => set({ events }),
  addEvent: (input) => {
    const event: CalendarEvent = {
      id: `ev-${Date.now()}`,
      title: input.title,
      description: input.description ?? "",
      category: input.category ?? "meetings",
      startDate: input.startDate,
      endDate: input.endDate,
      allDay: input.allDay ?? false,
      status: input.status ?? "planned",
      priority: input.priority ?? "medium",
      owner: input.owner ?? "Assistant",
      department: input.department ?? "General",
      attendees: input.attendees ?? [],
      checklist: input.checklist ?? [],
      attachments: input.attachments ?? [],
      notes: input.notes ?? "",
      isConfidential: input.isConfidential ?? false,
      recurrence: input.recurrence ?? "none",
      reminders: input.reminders ?? [60],
    };
    set({ events: [...get().events, event] });
    apiCreate("events", event);
    return event;
  },
  updateEvent: (id, patch) => {
    const existing = get().events.find((e) => e.id === id);
    if (!existing) return null;
    const updated = { ...existing, ...patch };
    set({ events: get().events.map((e) => (e.id === id ? updated : e)) });
    apiUpdate("events", id, updated);
    return updated;
  },
  deleteEvent: (id) => {
    const before = get().events.length;
    set({ events: get().events.filter((e) => e.id !== id) });
    const deleted = get().events.length < before;
    if (deleted) apiDelete("events", id);
    return deleted;
  },

  notes: initialNotes,
  setNotes: (notes) => set({ notes }),
  addNote: (input) => {
    const note: Note = { id: `note-${Date.now()}`, title: input.title, content: input.content ?? "", date: new Date(), createdAt: new Date() };
    set({ notes: [note, ...get().notes] });
    apiCreate("notes", note);
    return note;
  },
  updateNote: (id, patch) => {
    const existing = get().notes.find((n) => n.id === id);
    if (!existing) return null;
    const updated = { ...existing, ...patch };
    set({ notes: get().notes.map((n) => (n.id === id ? updated : n)) });
    apiUpdate("notes", id, updated);
    return updated;
  },
  deleteNote: (id) => {
    const before = get().notes.length;
    set({ notes: get().notes.filter((n) => n.id !== id) });
    const deleted = get().notes.length < before;
    if (deleted) apiDelete("notes", id);
    return deleted;
  },

  tasks: initialTasks,
  setTasks: (tasks) => set({ tasks }),
  addTask: (input) => {
    const task: Task = { id: `task-${Date.now()}`, title: input.title, completed: false, priority: input.priority ?? "medium", dueDate: input.dueDate ?? null, createdAt: new Date() };
    set({ tasks: [task, ...get().tasks] });
    apiCreate("tasks", task);
    return task;
  },
  toggleTask: (id) => {
    const existing = get().tasks.find((t) => t.id === id);
    if (!existing) return null;
    const updated = { ...existing, completed: !existing.completed };
    set({ tasks: get().tasks.map((t) => (t.id === id ? updated : t)) });
    apiUpdate("tasks", id, updated);
    return updated;
  },
  deleteTask: (id) => {
    const before = get().tasks.length;
    set({ tasks: get().tasks.filter((t) => t.id !== id) });
    const deleted = get().tasks.length < before;
    if (deleted) apiDelete("tasks", id);
    return deleted;
  },

  violations: [],
  addViolation: (data) => {
    const now = new Date().toISOString();
    const v: Violation = {
      ...data,
      id: crypto.randomUUID(),
      number: nextViolationNumber(get().violations),
      createdAt: now,
      updatedAt: now,
    };
    set({ violations: [...get().violations, v] });
    apiCreate("violations", v);
    return v;
  },
  updateViolation: (id, data) => {
    const existing = get().violations.find((v) => v.id === id);
    if (!existing) return null;
    const updated: Violation = { ...existing, ...data, updatedAt: new Date().toISOString() };
    if (data.status === "closed" && !existing.closedAt) updated.closedAt = new Date().toISOString();
    else if (data.status === "open") updated.closedAt = undefined;
    set({ violations: get().violations.map((v) => (v.id === id ? updated : v)) });
    apiUpdate("violations", id, updated);
    return updated;
  },
  emailSettings: DEFAULT_EMAIL_SETTINGS,
  setEmailSettings: (patch) => {
    const next = { ...get().emailSettings, ...patch };
    set({ emailSettings: next });
    persistEmailSettings(next);
  },
  resetEmailSettings: () => {
    set({ emailSettings: DEFAULT_EMAIL_SETTINGS });
    persistEmailSettings(DEFAULT_EMAIL_SETTINGS);
  },
  deleteViolation: (id) => {
    const before = get().violations.length;
    set({ violations: get().violations.filter((v) => v.id !== id) });
    const deleted = get().violations.length < before;
    if (deleted) apiDelete("violations", id);
    return deleted;
  },
  complianceSystems: mockComplianceSystems,
  addComplianceSystem: (data) => {
    const sys: ComplianceSystem = {
      id: `sys-${Date.now()}`,
      subcategories: [],
      ...data,
    };
    set({ complianceSystems: [...get().complianceSystems, sys] });
    apiCreate("compliance-systems", sys);
    return sys;
  },
  updateComplianceSystem: (id, patch) => {
    const existing = get().complianceSystems.find((s) => s.id === id);
    if (!existing) return null;
    const updated = { ...existing, ...patch };
    set({ complianceSystems: get().complianceSystems.map((s) => (s.id === id ? updated : s)) });
    apiUpdate("compliance-systems", id, updated);
    return updated;
  },
  deleteComplianceSystem: (id) => {
    const before = get().complianceSystems.length;
    set({ complianceSystems: get().complianceSystems.filter((s) => s.id !== id) });
    const deleted = get().complianceSystems.length < before;
    if (deleted) apiDelete("compliance-systems", id);
    return deleted;
  },
  addSubcategory: (systemId, sub) => {
    const existing = get().complianceSystems.find((s) => s.id === systemId);
    if (!existing) return null;
    const newSub: Subcategory = { id: `sub-${Date.now()}`, ...sub };
    const updated = { ...existing, subcategories: [...existing.subcategories, newSub] };
    set({ complianceSystems: get().complianceSystems.map((s) => (s.id === systemId ? updated : s)) });
    apiUpdate("compliance-systems", systemId, updated);
    return newSub;
  },
  updateSubcategory: (systemId, subId, patch) => {
    const existing = get().complianceSystems.find((s) => s.id === systemId);
    if (!existing) return null;
    const sub = existing.subcategories.find((x) => x.id === subId);
    if (!sub) return null;
    const updatedSub = { ...sub, ...patch };
    const updated = {
      ...existing,
      subcategories: existing.subcategories.map((x) => (x.id === subId ? updatedSub : x)),
    };
    set({ complianceSystems: get().complianceSystems.map((s) => (s.id === systemId ? updated : s)) });
    apiUpdate("compliance-systems", systemId, updated);
    return updatedSub;
  },
  deleteSubcategory: (systemId, subId) => {
    const existing = get().complianceSystems.find((s) => s.id === systemId);
    if (!existing) return false;
    const updated = { ...existing, subcategories: existing.subcategories.filter((x) => x.id !== subId) };
    set({ complianceSystems: get().complianceSystems.map((s) => (s.id === systemId ? updated : s)) });
    const deleted = updated.subcategories.length < existing.subcategories.length;
    if (deleted) apiUpdate("compliance-systems", systemId, updated);
    return deleted;
  },

  hydrated: false,
  hydrate: async () => {
    try {
      const [remediationItems, events, notes, tasks, violations, complianceSystems, emailSettings] = await Promise.all([
        apiList<RemediationItem>("remediation-items"),
        apiList<CalendarEvent>("events"),
        apiList<Note>("notes"),
        apiList<Task>("tasks"),
        apiList<Violation>("violations"),
        apiList<ComplianceSystem>("compliance-systems"),
        apiGetEmailSettings(),
      ]);
      set({
        remediationItems: remediationItems.length ? remediationItems : get().remediationItems,
        events: (events.length ? events : get().events).map((e) => ({
          ...e,
          startDate: new Date(e.startDate),
          endDate: new Date(e.endDate),
        })),
        notes: notes.map((n) => ({ ...n, date: new Date(n.date), createdAt: new Date(n.createdAt) })),
        tasks: tasks.map((t) => ({
          ...t,
          dueDate: t.dueDate ? new Date(t.dueDate) : null,
          createdAt: new Date(t.createdAt),
        })),
        violations,
        complianceSystems: complianceSystems.length ? complianceSystems : get().complianceSystems,
        emailSettings,
        hydrated: true,
      });
    } catch (e) {
      console.error("[hydrate] failed", e);
    }
  },
}));

// Re-export types for convenience
export type { RemediationItem, RemediationStatus, RemediationPriority, CalendarEvent, ComplianceSystem };
