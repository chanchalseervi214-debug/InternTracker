import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthPage } from "@/components/auth-page";
const mocks = vi.hoisted(() => ({ navigate: vi.fn(), signup: vi.fn(), login: vi.fn(), reset: vi.fn(), update: vi.fn(), logout: vi.fn(), state: { ready: true, session: null as null | { user: { email: string } }, recovery: false } }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => mocks.navigate, Link: ({ children }: { children: React.ReactNode }) => <span>{children}</span> }));
vi.mock("@/components/app-shell", () => ({ Logo: () => <span /> }));
vi.mock("@/components/auth-context", () => ({ useAuth: () => ({ ...mocks.state, logout: mocks.logout }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { signUp: mocks.signup, signInWithPassword: mocks.login, resetPasswordForEmail: mocks.reset, updateUser: mocks.update } } }));
afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); mocks.state.session = null; mocks.state.recovery = false; });
function fill(label: string, value: string) { fireEvent.change(screen.getByLabelText(label, { exact: true }), { target: { value } }); }
describe("Authentication provider wiring", () => {
  it("waits for email confirmation when signup has no session", async () => {
    mocks.signup.mockResolvedValue({ data: { user: { identities: [{ id: "identity" }] }, session: null }, error: null });
    render(<AuthPage mode="signup" />);
    fill("Full name", "Test Person"); fill("Email address", "person@example.com"); fill("Password", "strongpassword123"); fill("Confirm password", "strongpassword123");
    fireEvent.click(screen.getByRole("button", { name: "Create Account" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Check your email to confirm");
    expect(mocks.signup).toHaveBeenCalledWith({ email: "person@example.com", password: "strongpassword123", options: { emailRedirectTo: window.location.origin, data: { full_name: "Test Person" } } });
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
  it("navigates home only after provider login succeeds", async () => {
    mocks.login.mockResolvedValue({ error: null }); render(<AuthPage mode="login" />);
    fill("Email address", "person@example.com"); fill("Password", "strongpassword123"); fireEvent.click(screen.getByRole("button", { name: "Login" }));
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith({ to: "/", replace: true }));
  });
  it("requests recovery with the required public reset page", async () => {
    mocks.reset.mockResolvedValue({ error: null }); render(<AuthPage mode="forgot" />);
    fill("Email address", "person@example.com"); fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));
    expect(await screen.findByRole("status")).toHaveTextContent("If an account exists");
    expect(mocks.reset).toHaveBeenCalledWith("person@example.com", { redirectTo: `${window.location.origin}/reset-password` });
  });
  it("updates a recovery password without requiring current_password", async () => {
    mocks.state.session = { user: { email: "person@example.com" } }; mocks.state.recovery = true;
    mocks.update.mockResolvedValue({ error: null }); mocks.logout.mockResolvedValue(undefined);
    render(<AuthPage mode="reset" />); fill("New password", "strongpassword123"); fill("Confirm password", "strongpassword123");
    fireEvent.click(screen.getByRole("button", { name: "Update password" }));
    await waitFor(() => expect(mocks.logout).toHaveBeenCalled());
    expect(mocks.update).toHaveBeenCalledWith({ password: "strongpassword123" });
  });
});
