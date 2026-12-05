import { createElement, useState } from "react";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { AdminModuleProvider } from "../src/features/admin/AdminBridge";
import { adminRoutes } from "../src/features/admin/AdminRoutes";
import { seed } from "../src/demo/seed";
import { future } from "../src/features/admin/rules";
import { DemoProvider, useDemo } from "../src/demo/DemoContext";
import { MemoryRouter } from 'react-router-dom';
import AdminWorkspace from '../src/features/admin/AdminWorkspace.jsx';
import { useAuth } from '../src/context/AuthContext.jsx';
import * as adminApi from '../src/api/admin.js';
vi.mock('../src/context/AuthContext.jsx', () => ({ useAuth: vi.fn() }));
vi.mock('../src/api/admin.js', () => Object.fromEntries(['getDashboard', 'getActivity', 'getVendors', 'createVendor', 'updateVendor', 'changeVendorStatus', 'getAnnouncements', 'createAnnouncement', 'updateAnnouncement', 'removeAnnouncement', 'getMatches', 'createMatch', 'updateMatch', 'removeMatch', 'getVisitors', 'grantClub', 'revokeClub', 'getEvents', 'updateEvent', 'reviewEvent', 'getOffers', 'removeOffer'].map(name => [name, vi.fn()])));
function Harness({
  Page,
  initial = seed(),
  role = "admin",
  navigate = vi.fn(),
}) {
  const [data, setData] = useState(initial);
  const actions = {
    add: async (c, item) => {
      if (c === 'vendors') {
        const { representative, loginEmail, password: _password, ...business } = item;
        const id = 'created-vendor';
        setData(d => ({ ...d, vendors: [...d.vendors, { ...business, id, accountStatus: 'pending', isOpen: false }], users: [...d.users, { id: 'created-rep', name: representative, email: loginEmail, role: 'vendor', vendorId: id, club: '' }] }));
        return { ok: true };
      }
      setData((d) => ({ ...d, [c]: [...d[c], item] }));
      return { ok: true };
    },
    update: async (c, id, changes) => {
      setData((d) => ({
        ...d,
        [c]: d[c].map((x) => (x.id === id ? { ...x, ...changes } : x)),
      }));
      return { ok: true };
    },
    remove: async (c, id) => {
      setData((d) => ({ ...d, [c]: d[c].filter((x) => x.id !== id) }));
      return { ok: true };
    },
    reviewEvent: async (id, decision, reason) => {
      setData(d => ({ ...d, events: d.events.map(e => e.id === id ? { ...e, status: decision === 'approve' ? 'approved' : 'rejected', rejectReason: reason || '' } : e) }));
    },
  };
  return (
    <AdminModuleProvider
      auth={{ user: { id: "a1", name: "Admin", role } }}
      data={{ ...data, ...actions }}
      navigate={navigate}
    >
      {createElement(Page)}
      <output data-testid="snapshot" hidden>
        {JSON.stringify(data)}
      </output>
    </AdminModuleProvider>
  );
}
const page = (id) => adminRoutes.find((r) => r.screen === id).Component;
const state = () => JSON.parse(screen.getByTestId("snapshot").textContent);
describe("Owned admin screens", () => {
  it.each(adminRoutes)("renders $screen", (r) => {
    render(<Harness Page={r.Component} />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });
  it("hides admin content from a visitor", () => {
    render(<Harness Page={page("S18")} role="visitor" />);
    expect(
      screen.getByRole("heading", { name: "Access restricted" }),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Create vendor" })).toBeNull();
  });
  it("combines vendor search and account state", () => {
    render(<Harness Page={page("S18")} />);
    fireEvent.change(screen.getByRole("textbox", { name: "Search" }), {
      target: { value: "Campus" },
    });
    fireEvent.change(screen.getByLabelText("Account status"), {
      target: { value: "pending" },
    });
    expect(screen.getByText("No matching records")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByText("New Snack Corner")).toBeTruthy();
  });
  it("shows required vendor field errors and retains non-password input", async () => {
    render(<Harness Page={page("S18")} />);
    fireEvent.click(screen.getByRole("button", { name: "Create vendor" }));
    fireEvent.change(screen.getByLabelText(/Business name/), {
      target: { value: "Keep this name" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Create pending account" }),
    );
    await screen.findByRole("alert");
    expect(screen.getByLabelText(/Business name/).value).toBe("Keep this name");
    expect(
      screen.getByLabelText(/Representative name/).getAttribute("aria-invalid"),
    ).toBe("true");
  });
  it("creates one pending vendor plus one linked representative", async () => {
    render(<Harness Page={page("S18")} />);
    fireEvent.click(screen.getByRole("button", { name: "Create vendor" }));
    for (const [name, value] of [
      ["Representative name", "Demo Rep"],
      ["Login email", "created@demo.test"],
      ["Initial demo password", "Demo1234"],
      ["Business name", "Created Business"],
      ["Written location", "Unit 30"],
      ["Description", "A newly created demo business."],
    ])
      fireEvent.change(screen.getByLabelText(new RegExp(name)), {
        target: { value },
      });
    const submit = screen.getByRole("button", {
      name: "Create pending account",
    });
    fireEvent.click(submit);
    fireEvent.click(submit);
    await waitFor(() =>
      expect(
        state().vendors.filter((v) => v.name === "Created Business"),
      ).toHaveLength(1),
    );
    const vendor = state().vendors.find((v) => v.name === "Created Business");
    expect(vendor.accountStatus).toBe("pending");
    expect(state().users.filter((u) => u.vendorId === vendor.id)).toHaveLength(
      1,
    );
  });
  it("archives only after confirmation and preserves requests", async () => {
    render(<Harness Page={page("S18")} />);
    const row = screen.getByText("Campus Bites").closest("tr");
    fireEvent.click(within(row).getByRole("button", { name: "Archive" }));
    expect(state().vendors.find((v) => v.id === "v1").accountStatus).toBe(
      "active",
    );
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Archive",
        exact: true,
      }),
    );
    await waitFor(() =>
      expect(state().vendors.find((v) => v.id === "v1").accountStatus).toBe(
        "archived",
      ),
    );
    expect(state().requests).toHaveLength(19);
  });
  it("rejects a match whose publication is after kick-off", async () => {
    render(<Harness Page={page("S20")} />);
    fireEvent.click(screen.getByRole("button", { name: /Match screenings/ }));
    fireEvent.click(screen.getByRole("button", { name: "New match" }));
    for (const [name, value] of [
      ["First team", "A"],
      ["Second team", "B"],
      ["Screening location", "Atrium"],
      ["Match date and time (Riyadh)", "2026-12-10T18:00"],
      ["Publication date and time (Riyadh)", "2026-12-10T19:00"],
    ])
      fireEvent.change(
        screen.getByLabelText(new RegExp(name.replace(/[()]/g, "\\$&"))),
        { target: { value } },
      );
    fireEvent.click(screen.getByRole("button", { name: "Save content" }));
    await screen.findByText("Publication cannot be after kick-off.", {
      selector: ".mh-field-error",
    });
    expect(state().matches).toHaveLength(1);
  });
  it("grants and revokes club permission without changing event snapshots", async () => {
    render(<Harness Page={page("S21")} />);
    fireEvent.click(screen.getByRole("button", { name: "Grant permission" }));
    fireEvent.change(screen.getByLabelText(/Assigned club/), {
      target: { value: "Design Club" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save permission" }));
    await waitFor(() =>
      expect(state().users.find((u) => u.id === "u1").club).toBe("Design Club"),
    );
    const row = screen.getByText("Ahmed Al Omar").closest("tr");
    fireEvent.click(within(row).getByRole("button", { name: "Revoke" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Revoke permission", exact: true }),
    );
    await waitFor(() =>
      expect(state().users.find((u) => u.id === "u1").club).toBe(""),
    );
    expect(state().events[0].club).toBe("Computing Club");
    expect(state().events).toHaveLength(3);
  });
  it("saves event edits without approval", async () => {
    render(<Harness Page={page("S22")} />);
    const row = screen.getByText("Project showcase").closest("tr");
    fireEvent.click(within(row).getByRole("button", { name: "Review / Edit" }));
    fireEvent.change(screen.getByLabelText(/Event title/), {
      target: { value: "Revised showcase" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save edits" }));
    await waitFor(() =>
      expect(state().events.find((e) => e.id === "e2").title).toBe(
        "Revised showcase",
      ),
    );
    expect(state().events.find((e) => e.id === "e2").status).toBe("pending");
  });
  it("blocks approval for an already-started event", async () => {
    const initial = seed();
    initial.events[1].startAt = future(-1);
    render(<Harness Page={page("S22")} initial={initial} />);
    const row = screen.getByText("Project showcase").closest("tr");
    fireEvent.click(within(row).getByRole("button", { name: "Review / Edit" }));
    fireEvent.click(screen.getByRole("button", { name: "Approve event" }));
    await screen.findByText("Events that have started cannot be approved.", {
      selector: ".mh-field-error",
    });
    expect(state().events[1].status).toBe("pending");
  });
  it("records an offer removal reason while preserving the content", async () => {
    render(<Harness Page={page("S23")} />);
    const row = screen.getByText("Sandwich and drink offer").closest("tr");
    fireEvent.click(
      within(row).getByRole("button", { name: "Review / Remove" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Remove offer", exact: true }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Remove offer", exact: true }),
    );
    await screen.findByRole("alert");
    fireEvent.change(screen.getByLabelText(/Reason/), {
      target: { value: "Promotion information is incomplete." },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Remove offer", exact: true }),
    );
    await waitFor(() => expect(state().offers[0].removed).toBe(true));
    expect(state().offers[0].removedReason).toBe(
      "Promotion information is incomplete.",
    );
    expect(state().offers[0].title).toBe("Sandwich and drink offer");
  });
  it("keeps typing focus and closes a modal with Escape", async () => {
    const user = userEvent.setup();
    render(<Harness Page={page("S18")} />);
    await user.click(screen.getByRole("button", { name: "Create vendor" }));
    const field = screen.getByLabelText(/Business name/);
    await user.click(field);
    await user.type(field, "Continuous typing");
    expect(field.value).toBe("Continuous typing");
    expect(document.activeElement).toBe(field);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("traps keyboard focus in the dialog", async () => {
    const user = userEvent.setup();
    render(<Harness Page={page("S18")} />);
    await user.click(screen.getByRole("button", { name: "Create vendor" }));
    const dialog = screen.getByRole("dialog"),
      last = within(dialog).getByRole("button", {
        name: "Create pending account",
      });
    last.focus();
    await user.tab();
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).toBe(
      within(dialog).getByRole("button", { name: "Close dialog" }),
    );
  });
});
function Probe() {
  const { data, switchAccount, sessionError } = useDemo();
  return (
    <>
      <button
        onClick={() => data.update("vendors", "v1", { name: "Saved name" })}
      >
        Save
      </button>
      <button onClick={() => switchAccount("user-v7")}>Blocked vendor</button>
      <output data-testid="stored">{data.vendors[0].name}</output>
      <p>{sessionError}</p>
    </>
  );
}
describe("Isolated preview context", () => {
  it("persists changes across remounts", async () => {
    const view = render(
      <DemoProvider>
        <Probe />
      </DemoProvider>,
    );
    fireEvent.click(screen.getByText("Save"));
    await waitFor(() =>
      expect(screen.getByTestId("stored").textContent).toBe("Saved name"),
    );
    view.unmount();
    render(
      <DemoProvider>
        <Probe />
      </DemoProvider>,
    );
    expect(screen.getByTestId("stored").textContent).toBe("Saved name");
  });
  it("blocks suspended vendor demo login", async () => {
    render(
      <DemoProvider>
        <Probe />
      </DemoProvider>,
    );
    fireEvent.click(screen.getByText("Blocked vendor"));
    expect(
      screen.getByText("Unable to sign in with these credentials."),
    ).toBeTruthy();
  });
});

describe('Phase 5 admin workspace through the API adapter', () => {
  let db;
  beforeEach(() => {
    vi.clearAllMocks();
    db = seed();
    useAuth.mockReturnValue({ user: { id: 'a1', name: 'Admin', role: 'admin' } });
    adminApi.getDashboard.mockImplementation(async () => ({ vendorCounts: { active: 5, pending: 1, suspended: 1, archived: 0 }, pendingEvents: 1, requests: { total: 123, byType: { restaurant: 100, barber: 20, laundry: 3 }, byTypeAndStatus: { restaurant: { Pending: 100 } } }, activity: db.activity }));
    adminApi.getVendors.mockImplementation(async () => ({ vendors: db.vendors.map(v => ({ ...v, representative: db.users.find(u => u.vendorId === v.id) })), categories: db.categories }));
    adminApi.getVisitors.mockImplementation(async () => ({ visitors: db.users.filter(u => u.role === 'visitor') }));
    for (const [method, collection] of [['getAnnouncements', 'announcements'], ['getMatches', 'matches'], ['getEvents', 'events'], ['getOffers', 'offers']]) adminApi[method].mockImplementation(async () => ({ [collection]: [...db[collection]] }));
  });
  const mount = id => render(<MemoryRouter><AdminWorkspace>{createElement(page(id))}</AdminWorkspace></MemoryRouter>);
  async function fillVendor() {
    await screen.findByRole('button', { name: 'Create vendor' });
    fireEvent.click(screen.getByRole('button', { name: 'Create vendor' }));
    for (const [name, value] of [['Representative name', 'API Rep'], ['Login email', 'api@demo.test'], ['Initial demo password', 'Example123'], ['Business name', 'API Shop'], ['Written location', 'Unit 10'], ['Description', 'A new shop']]) fireEvent.change(screen.getByLabelText(new RegExp(name)), { target: { value } });
  }
  it('uses server aggregates rather than counting browser mock requests', async () => {
    mount('S17');
    expect(screen.getByText('Loading admin data…')).toBeTruthy();
    expect(await screen.findByText('123 total')).toBeTruthy();
    expect(adminApi.getDashboard).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('mallhub-demo')).toBeNull();
  });
  it('shows a loading error and can retry without silently using mock data', async () => {
    adminApi.getDashboard.mockRejectedValueOnce(new Error('Backend offline'));
    mount('S18');
    expect(await screen.findByText('Backend offline')).toBeTruthy();
    expect(screen.queryByText('Campus Bites')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Campus Bites')).toBeTruthy();
  });
  it('creates a linked vendor through exactly one endpoint, ignoring double submission', async () => {
    adminApi.createVendor.mockImplementation(async body => {
      db.vendors.push({ ...body, id: 'api-new', accountStatus: 'pending', isOpen: false });
      db.users.push({ id: 'api-rep', vendorId: 'api-new', name: body.representative, email: body.loginEmail, role: 'vendor' });
      return { vendor: db.vendors.at(-1), representative: db.users.at(-1) };
    });
    mount('S18'); await fillVendor();
    const submit = screen.getByRole('button', { name: 'Create pending account' });
    fireEvent.click(submit); fireEvent.click(submit);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(adminApi.createVendor).toHaveBeenCalledTimes(1);
    expect(adminApi.createVendor.mock.calls[0][0]).toMatchObject({ representative: 'API Rep', loginEmail: 'api@demo.test', name: 'API Shop' });
    expect(adminApi.createVendor.mock.calls[0][0]).not.toHaveProperty('role');
    expect(localStorage.getItem('mallhub-demo')).toBeNull();
  });
  it('keeps form values and displays server field errors next to inputs', async () => {
    adminApi.createVendor.mockRejectedValueOnce(Object.assign(new Error('Email already registered'), { status: 409, fields: { loginEmail: 'Choose a different login email.' } }));
    mount('S18'); await fillVendor();
    fireEvent.click(screen.getByRole('button', { name: 'Create pending account' }));
    await screen.findByText('Choose a different login email.', { selector: '.mh-field-error' });
    expect(screen.getByLabelText(/Login email/).getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByLabelText(/Business name/).value).toBe('API Shop');
  });
  it('maps archive to the status endpoint and does not erase requests locally', async () => {
    adminApi.changeVendorStatus.mockImplementation(async (id, action) => {
      expect(action).toBe('archive'); db.vendors = db.vendors.map(v => v.id === id ? { ...v, accountStatus: 'archived' } : v); return {};
    });
    mount('S18');
    const row = (await screen.findByText('Campus Bites')).closest('tr');
    fireEvent.click(within(row).getByRole('button', { name: 'Archive' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Archive', exact: true }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(adminApi.changeVendorStatus).toHaveBeenCalledWith('v1', 'archive');
    expect(db.requests).toHaveLength(19);
  });
  it('sends event edits and a separate review decision, preserving read-only history', async () => {
    adminApi.updateEvent.mockImplementation(async (id, body) => { db.events = db.events.map(e => e.id === id ? { ...e, ...body } : e); return {}; });
    adminApi.reviewEvent.mockImplementation(async (id, decision) => { db.events = db.events.map(e => e.id === id ? { ...e, status: decision === 'approve' ? 'approved' : 'rejected' } : e); return {}; });
    mount('S22');
    const row = (await screen.findByText('Project showcase')).closest('tr');
    fireEvent.click(within(row).getByRole('button', { name: 'Review / Edit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Approve event' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(adminApi.updateEvent.mock.calls[0][1]).not.toHaveProperty('status');
    expect(adminApi.reviewEvent).toHaveBeenCalledWith('e2', 'approve', undefined);
    expect(screen.queryByRole('button', { name: 'Review / Edit' })).toBeNull();
  });
  it('keeps a successful mutation successful if the follow-up reload fails', async () => {
    adminApi.createVendor.mockImplementation(async () => {
      adminApi.getDashboard.mockRejectedValueOnce(new Error('Saved, refresh unavailable'));
      return { vendor: { id: 'new' } };
    });
    mount('S18'); await fillVendor();
    fireEvent.click(screen.getByRole('button', { name: 'Create pending account' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await screen.findByText('Saved, refresh unavailable')).toBeTruthy();
    expect(adminApi.createVendor).toHaveBeenCalledTimes(1);
  });
  it('does not load admin data for a visitor', async () => {
    useAuth.mockReturnValue({ user: { id: 'u1', role: 'visitor' } });
    mount('S18');
    expect(await screen.findByText('Access restricted')).toBeTruthy();
    expect(adminApi.getDashboard).not.toHaveBeenCalled();
  });
});
