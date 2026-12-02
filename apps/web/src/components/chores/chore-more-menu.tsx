"use client";

import { useRouter } from "next/navigation";

import { OverflowMenu } from "@/components/ui/overflow-menu";

export interface ChoreMoreMenuProps {
  /** Accessible name of the menu button (translated by the caller). */
  readonly label: string;
  readonly items: readonly { readonly id: string; readonly label: string; readonly href: string }[];
}

/** The secondary pages of the chores module in one menu (UI/UX review #26). */
export function ChoreMoreMenu({ label, items }: ChoreMoreMenuProps) {
  const router = useRouter();
  return (
    <OverflowMenu
      label={label}
      items={items.map((item) => ({
        id: item.id,
        label: item.label,
        onSelect: () => {
          router.push(item.href);
        },
      }))}
    />
  );
}
