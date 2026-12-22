import { useState } from "react";
import { Link } from "react-router";
import { ChevronRight } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { hasPassword } from "../../lib/hasPassword";
import { useCategories } from "../../context/CategoriesContext";
import { supabase } from "../../../lib/supabase";
import { SectionHeader } from "../ui/section-header";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { ConfirmDialog } from "../ConfirmDialog";
import { SettingsPanel, SettingsRow, SavedFlash, useSavedFlash } from "./SettingsRow";

export function PasswordChangeRow() {
  const { updatePassword, user } = useAuth();
  // An account made with a code, Google or Apple has no password to confirm: it adds one.
  const adding = !hasPassword(user);
  const [editing, setEditing] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { saved, flash } = useSavedFlash();

  const reset = () => {
    setCurrent("");
    setNext("");
    setConfirm("");
    setError(null);
    setEditing(false);
  };

  const save = async () => {
    if (saving) return;
    if (!adding && !current) {
      setError("Enter your current password.");
      return;
    }
    if (next.length < 10) {
      setError("Your new password needs at least 10 characters.");
      return;
    }
    if (next !== confirm) {
      setError("Those two don’t match.");
      return;
    }
    setSaving(true);
    setError(null);
    // updateUser() doesn't check the current password on its own — it just
    // sets a new one for whoever already holds a valid session — so the
    // "current password" field is verified here first, by re-authenticating
    // with it, before actually changing anything.
    if (!adding) {
      const { error: verifyError } = await supabase!.auth.signInWithPassword({
        email: user!.email!,
        password: current,
      });
      if (verifyError) {
        setSaving(false);
        setError("Your current password isn’t right.");
        return;
      }
    }
    const result = await updatePassword(next);
    setSaving(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    reset();
    flash();
  };

  if (!editing) {
    return (
      <SettingsRow label="Password" description={adding ? "Optional. You can always log in with a code." : "Change your password."}>
        <div className="flex items-center justify-end gap-3">
          {saved && <SavedFlash show />}
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            {adding ? "Add a password" : "Change password"}
          </Button>
        </div>
      </SettingsRow>
    );
  }

  return (
    <div className="px-4 py-4 tab:px-5">
      <div className="mb-3 text-small">Password</div>
      <div className="grid gap-3 tab:max-w-sm">
        {!adding && (
          <div>
            <Label htmlFor="pw-current" className="mb-1.5 block text-caption">
              Current password
            </Label>
            <Input
              id="pw-current"
              type="password"
              autoComplete="current-password"
              className="border-input"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
            />
          </div>
        )}
        <div>
          <Label htmlFor="pw-next" className="mb-1.5 block text-caption">
            {adding ? "Password" : "New password"}
          </Label>
          <Input
            id="pw-next"
            type="password"
            autoComplete="new-password"
            className="border-input"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            placeholder="At least 10 characters"
          />
        </div>
        <div>
          <Label htmlFor="pw-confirm" className="mb-1.5 block text-caption">
            {adding ? "Confirm password" : "Confirm new password"}
          </Label>
          <Input
            id="pw-confirm"
            type="password"
            autoComplete="new-password"
            className="border-input"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </div>
      </div>
      {error && <p className="mt-2 text-caption text-destructive">{error}</p>}
      <div className="mt-3 flex gap-2">
        <Button variant="outline" size="sm" onClick={reset} disabled={saving}>
          Cancel
        </Button>
        <Button busy={saving} size="sm" onClick={save} disabled={saving}>
          {adding ? "Add a password" : "Change password"}
        </Button>
      </div>
    </div>
  );
}

function AdminLinkRow({ to, label, badge }: { to: string; label: string; badge?: number }) {
  return (
    <Link
      to={to}
      className="flex min-h-11 items-center justify-between gap-3 px-4 py-4 text-small transition-colors hover:bg-surface-muted tab:px-5"
    >
      <span>
        {label}
        {!!badge && <span className="ml-2 text-caption text-destructive">{badge} waiting</span>}
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  );
}

export function AccountSection() {
  const { user, signOutEverywhere } = useAuth();
  const { isAdmin, pendingCount } = useCategories();
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (!user) return null;

  return (
    <section>
      <SectionHeader n={3} eyebrow="ACCOUNT" title="Account" />
      <p className="mb-4 text-small text-muted-foreground">
        Your login details, and every device you’re logged into.
      </p>
      <SettingsPanel>
        <SettingsRow label="Email" description="Signing in and account notices go here.">
          <span className="text-small text-muted-foreground">{user.email}</span>
        </SettingsRow>
        {/* Every account type: "Add a password" for one without, "Change password" for one with. */}
        <PasswordChangeRow />
        <SettingsRow
          label="Log out everywhere"
          description="Ends every session on every device, including this one."
        >
          <Button variant="outline" size="sm" onClick={() => setConfirmOpen(true)}>
            Log out everywhere
          </Button>
        </SettingsRow>
      </SettingsPanel>

      {isAdmin && (
        <>
          <p className="mb-2 mt-6 text-caption tracking-[0.08em] text-muted-foreground">Site admin</p>
          <SettingsPanel>
            <AdminLinkRow to="/admin/spaces" label="Manage Spaces" />
            <AdminLinkRow to="/admin/corners" label="Manage Corners" />
            <AdminLinkRow to="/admin/categories" label="Review category suggestions" badge={pendingCount} />
            <AdminLinkRow to="/admin/reports" label="Reports" />
            <AdminLinkRow to="/admin/invites" label="Invites" />
            <AdminLinkRow to="/admin/city-picks" label="City picks" />
            <AdminLinkRow to="/admin/drops" label="Soosh drops" />
            <AdminLinkRow to="/admin/bots" label="Your bots" />
            <AdminLinkRow to="/admin/weekly-schedule" label="Weekly schedule" />
          </SettingsPanel>
        </>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Log out everywhere?"
        description="This ends every logged-in session for your account, including the one you’re using right now."
        confirmLabel="Log out everywhere"
        onConfirm={async () => {
          await signOutEverywhere();
          setConfirmOpen(false);
        }}
      />
    </section>
  );
}
