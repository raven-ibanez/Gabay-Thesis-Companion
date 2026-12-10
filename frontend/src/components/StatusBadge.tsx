import React from "react";

export type BadgeTone =
  | "verified"
  | "pending"
  | "returned"
  | "active"
  | "neutral"
  | "dark";

const PILL_STYLES: Record<BadgeTone, string> = {
  verified:
    "bg-gabay-status-verified-bg text-gabay-status-verified border-emerald-200",
  pending:
    "bg-gabay-status-pending-bg text-gabay-status-pending border-amber-200",
  returned:
    "bg-gabay-status-returned-bg text-gabay-status-returned border-red-200",
  active: "bg-[#E0F7FE] text-[#0284C7] border-[#BAE6FD]",
  neutral: "bg-gabay-card-muted text-neutral-700 border-gabay-border",
  dark: "bg-gabay-charcoal text-white border-gabay-charcoal",
};

const TEXT_ONLY_STYLES: Record<BadgeTone, string> = {
  verified: "text-gabay-status-verified",
  pending: "text-gabay-status-pending",
  returned: "text-gabay-status-returned",
  active: "text-[#0284C7]",
  neutral: "text-neutral-600",
  dark: "text-[#0A0A0A]",
};

export function resolveStatusTone(status: string): BadgeTone {
  switch (status.toLowerCase()) {
    case "verified":
    case "approved":
    case "completed":
    case "done":
    case "endorsed_for_defense":
    case "mock_pass":
    case "present":
      return "verified";
    case "pending":
    case "revision_required":
    case "minor_revision":
    case "for_review":
    case "in_review":
    case "partial":
    case "mock_needs_review":
      return "pending";
    case "rejected":
    case "returned":
    case "delayed":
    case "major_revision":
    case "absent":
      return "returned";
    case "in_progress":
    case "submitted":
    case "under_review":
    case "current":
      return "active";
    case "archived":
      return "dark";
    default:
      return "neutral";
  }
}

export function formatStatusLabel(status: string): string {
  const map: Record<string, string> = {
    in_progress: "In Progress",
    endorsed_for_defense: "Endorsed / Ready for Defense",
    defense_cleared: "Post-Defense Cleared",
    archived: "Archived",
    not_started: "Not Started",
    todo: "To Do",
    for_review: "In Review",
    done: "Completed",
    submitted: "Submitted",
    under_review: "Under Review",
    revision_required: "Revision Required",
    approved: "Approved",
    minor_revision: "Minor Revision",
    major_revision: "Major Revision",
    comment: "Comment",
    pending: "Pending",
    verified: "Verified",
    rejected: "Returned",
    mock_pass: "Aligned (Mock)",
    mock_needs_review: "Needs Review (Mock)",
  };
  return map[status] ?? status.replaceAll("_", " ");
}

export function StatusBadge({
  status,
  label,
  tone,
  variant = "pill",
  className = "",
}: {
  status?: string;
  label?: string;
  tone?: BadgeTone;
  variant?: "pill" | "text";
  className?: string;
}) {
  const resolvedTone = tone ?? (status ? resolveStatusTone(status) : "neutral");
  const display = label ?? (status ? formatStatusLabel(status) : "");

  if (variant === "text") {
    return (
      <span
        className={`text-xs font-semibold ${TEXT_ONLY_STYLES[resolvedTone]} ${className}`}
      >
        {display}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${PILL_STYLES[resolvedTone]} ${className}`}
    >
      {display}
    </span>
  );
}
