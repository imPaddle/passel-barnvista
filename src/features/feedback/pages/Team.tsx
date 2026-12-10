import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Mail, X } from "lucide-react";
import { supabase } from "../lib/client";
import { useFeedbackProject } from "../hooks/useFeedbackProject";
import { useCurrentMember } from "../hooks/useCurrentMember";
import { useAuth } from "@/lib/auth";
import { FeedbackLayout } from "../components/FeedbackLayout";
import type { Invite, ProjectMember, Profile, Role } from "../lib/types";

type MemberWithProfile = ProjectMember & { profile: Profile | null };

const roleBadge = (role: Role) => {
  const variant: Record<Role, string> = {
    admin: "bg-foreground text-background",
    member: "bg-muted text-foreground",
    viewer: "bg-muted/50 text-muted-foreground",
  };
  return <Badge className={variant[role]}>{role}</Badge>;
};

export const Team = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { data: project } = useFeedbackProject();
  const { data: currentMember } = useCurrentMember();
  const isAdmin = currentMember?.role === "admin";

  const membersQuery = useQuery({
    queryKey: ["feedback", "members", project?.id],
    enabled: !!project,
    queryFn: async (): Promise<MemberWithProfile[]> => {
      const { data: members, error: memberErr } = await supabase
        .schema("feedback")
        .from("project_members")
        .select("*")
        .eq("project_id", project!.id)
        .order("created_at");
      if (memberErr) throw memberErr;

      const userIds = (members ?? []).map((m) => m.user_id);
      let profilesById = new Map<string, Profile>();
      if (userIds.length) {
        const { data: profiles, error: profileErr } = await supabase
          .schema("feedback")
          .from("profiles")
          .select("*")
          .in("id", userIds);
        if (profileErr) throw profileErr;
        profilesById = new Map((profiles ?? []).map((p) => [p.id, p as Profile]));
      }
      return (members as ProjectMember[]).map((m) => ({
        ...m,
        profile: profilesById.get(m.user_id) ?? null,
      }));
    },
  });

  const invitesQuery = useQuery({
    queryKey: ["feedback", "invites", project?.id],
    enabled: !!project && isAdmin,
    queryFn: async (): Promise<Invite[]> => {
      const { data, error } = await supabase
        .schema("feedback")
        .from("invites")
        .select("*")
        .eq("project_id", project!.id)
        .order("created_at");
      if (error) throw error;
      return (data ?? []) as Invite[];
    },
  });

  const inviteMutation = useMutation({
    mutationFn: async ({ email, role }: { email: string; role: Role }) => {
      if (!project) throw new Error("No project");
      const normalised = email.trim().toLowerCase();
      // 1. Record the pending invite (role).
      const { error: insertErr } = await supabase
        .schema("feedback")
        .from("invites")
        .insert({
          project_id: project.id,
          email: normalised,
          role,
          invited_by: user?.id ?? null,
        });
      if (insertErr) throw insertErr;
      // 2. Send the magic-link email so they have a way in.
      const { error: otpErr } = await supabase.auth.signInWithOtp({
        email: normalised,
        options: {
          emailRedirectTo: `${window.location.origin}/feedback`,
        },
      });
      if (otpErr) throw otpErr;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["feedback", "invites", project?.id] });
    },
  });

  const revokeInvite = useMutation({
    mutationFn: async (email: string) => {
      if (!project) throw new Error("No project");
      const { error } = await supabase
        .schema("feedback")
        .from("invites")
        .delete()
        .eq("project_id", project.id)
        .eq("email", email);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["feedback", "invites", project?.id] });
    },
  });

  const updateRole = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: Role }) => {
      if (!project) throw new Error("No project");
      const { error } = await supabase
        .schema("feedback")
        .from("project_members")
        .update({ role })
        .eq("project_id", project.id)
        .eq("user_id", userId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["feedback", "members", project?.id] });
    },
  });

  const removeMember = useMutation({
    mutationFn: async (userId: string) => {
      if (!project) throw new Error("No project");
      const { error } = await supabase
        .schema("feedback")
        .from("project_members")
        .delete()
        .eq("project_id", project.id)
        .eq("user_id", userId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["feedback", "members", project?.id] });
    },
  });

  return (
    <FeedbackLayout title="Team">
      <div className="space-y-6">
        {isAdmin && <InviteForm onInvite={(email, role) => inviteMutation.mutate({ email, role })} pending={inviteMutation.isPending} error={inviteMutation.error?.message ?? null} />}

        <Card>
          <CardContent className="p-0">
            <div className="px-5 py-3 border-b border-border flex items-center justify-between">
              <h2 className="text-sm font-medium">Members</h2>
              <span className="text-xs text-muted-foreground">
                {membersQuery.data?.length ?? 0}
              </span>
            </div>
            <ul className="divide-y divide-border">
              {(membersQuery.data ?? []).map((m) => {
                const isSelf = m.user_id === user?.id;
                return (
                  <li key={m.user_id} className="px-5 py-3 flex items-center gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">
                        {m.profile?.display_name ?? "Unknown"}
                        {isSelf && <span className="text-xs text-muted-foreground"> (you)</span>}
                      </div>
                      <div className="text-xs text-muted-foreground truncate">
                        {m.profile?.email ?? ""}
                      </div>
                    </div>
                    {isAdmin && !isSelf ? (
                      <Select
                        value={m.role}
                        onValueChange={(value) =>
                          updateRole.mutate({ userId: m.user_id, role: value as Role })
                        }
                      >
                        <SelectTrigger className="h-8 w-28 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="admin">admin</SelectItem>
                          <SelectItem value="member">member</SelectItem>
                          <SelectItem value="viewer">viewer</SelectItem>
                        </SelectContent>
                      </Select>
                    ) : (
                      roleBadge(m.role)
                    )}
                    {isAdmin && !isSelf && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeMember.mutate(m.user_id)}
                      >
                        Remove
                      </Button>
                    )}
                  </li>
                );
              })}
              {!membersQuery.data?.length && (
                <li className="px-5 py-6 text-sm text-muted-foreground">No members yet.</li>
              )}
            </ul>
          </CardContent>
        </Card>

        {isAdmin && (
          <Card>
            <CardContent className="p-0">
              <div className="px-5 py-3 border-b border-border flex items-center justify-between">
                <h2 className="text-sm font-medium">Pending invites</h2>
                <span className="text-xs text-muted-foreground">
                  {invitesQuery.data?.length ?? 0}
                </span>
              </div>
              <ul className="divide-y divide-border">
                {(invitesQuery.data ?? []).map((inv) => (
                  <li key={inv.email} className="px-5 py-3 flex items-center gap-4">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm truncate">{inv.email}</div>
                    </div>
                    {roleBadge(inv.role)}
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => revokeInvite.mutate(inv.email)}
                      aria-label="Revoke invite"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
                {!invitesQuery.data?.length && (
                  <li className="px-5 py-6 text-sm text-muted-foreground">
                    No pending invites.
                  </li>
                )}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>
    </FeedbackLayout>
  );
};

interface InviteFormProps {
  onInvite: (email: string, role: Role) => void;
  pending: boolean;
  error: string | null;
}

const InviteForm = ({ onInvite, pending, error }: InviteFormProps) => {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("member");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    onInvite(email.trim(), role);
    setEmail("");
  };

  return (
    <Card>
      <CardContent className="p-5">
        <form onSubmit={submit} className="flex flex-col sm:flex-row gap-3 sm:items-end">
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="invite-email" className="text-xs uppercase tracking-wide">
              Invite by email
            </Label>
            <Input
              id="invite-email"
              type="email"
              placeholder="teammate@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={pending}
            />
          </div>
          <div className="w-full sm:w-36 space-y-1.5">
            <Label className="text-xs uppercase tracking-wide">Role</Label>
            <Select value={role} onValueChange={(v) => setRole(v as Role)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="admin">admin</SelectItem>
                <SelectItem value="member">member</SelectItem>
                <SelectItem value="viewer">viewer</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" disabled={pending || !email.trim()}>
            {pending ? "Sending..." : "Send invite"}
          </Button>
        </form>
        {error && <p className="text-xs text-destructive mt-2">{error}</p>}
        <p className="text-xs text-muted-foreground mt-3">
          They will receive a magic-link sign-in email. Their role is granted
          automatically on first sign-in.
        </p>
      </CardContent>
    </Card>
  );
};
