"use client";

import { useRef } from "react";
import type { SessionUser } from "@/lib/session";
import { UserAvatar } from "./avatar";
import { LogOutIcon } from "./icons";
import { Menu, MenuContent, MenuItem, MenuItemIcon, MenuSeparator, MenuTrigger, itemClass, popupClass } from "./menu";

/** The account menu: just the avatar in a header, or a whole row with the name in the sidebar. */
export function UserMenu({ user, rowClass }: { user: SessionUser; rowClass?: string }) {
  const name = user.globalName ?? user.username;
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <>
      <form ref={formRef} action="/api/auth/logout" method="post" hidden />
      <Menu onAction={(value) => value === "sign-out" && formRef.current?.requestSubmit()}>
        <MenuTrigger
          aria-label={`Account, ${name}`}
          className={
            rowClass
              ? `${rowClass} text-fg-2 data-open:bg-hover [@media(hover:hover)]:hover:bg-hover [@media(hover:hover)]:hover:text-fg`
              : "pressable grid size-8 place-items-center rounded-full outline-offset-1"
          }
        >
          <UserAvatar user={user} size={rowClass ? 18 : 24} />
          {rowClass ? <span className="min-w-0 flex-1 truncate text-left">{name}</span> : null}
        </MenuTrigger>
        <MenuContent side={rowClass ? "top" : "bottom"} sideOffset={4} align={rowClass ? "start" : "end"} className={`${popupClass} w-56`}>
          <div className="px-2 pt-1.5 pb-2">
            <div className="truncate font-medium">{name}</div>
            <div className="truncate text-xs text-fg-3">@{user.username}</div>
          </div>
          <MenuSeparator className="-mx-1 my-1 h-px bg-line" />
          <MenuItem value="sign-out" className={itemClass}>
            <MenuItemIcon className="text-fg-3">
              <LogOutIcon />
            </MenuItemIcon>
            Sign out
          </MenuItem>
        </MenuContent>
      </Menu>
    </>
  );
}
