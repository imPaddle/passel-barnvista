export type Role = "admin" | "member" | "viewer";
export type IssueStatus = "open" | "in_review" | "for_approval" | "resolved" | "wont_fix";
export type IssueSeverity = "low" | "medium" | "high";

export interface Project {
  id: string;
  slug: string;
  name: string;
  issue_prefix: string;
  created_at: string;
}

export interface Profile {
  id: string;
  display_name: string;
  email: string | null;
  avatar_url: string | null;
}

export interface ProjectMember {
  project_id: string;
  user_id: string;
  role: Role;
  created_at: string;
  profile?: Profile;
}

export interface Invite {
  project_id: string;
  email: string;
  role: Role;
  invited_by: string | null;
  created_at: string;
}

export interface Tag {
  id: string;
  project_id: string;
  name: string;
  color: string;
  description: string | null;
  created_at: string;
}
