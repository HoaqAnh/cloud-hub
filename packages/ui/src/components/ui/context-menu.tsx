import type { ComponentProps } from "react"
import { ContextMenu as Menu } from "radix-ui"
import { cn } from "../../lib/utils"

export const ContextMenu = Menu.Root
export const ContextMenuTrigger = Menu.Trigger
export const ContextMenuGroup = Menu.Group

export function ContextMenuContent({ className, ...props }: ComponentProps<typeof Menu.Content>) {
  return (
    <Menu.Portal>
      <Menu.Content
        data-slot="context-menu-content"
        className={cn("z-50 max-h-(--radix-context-menu-content-available-height) min-w-32 overflow-y-auto rounded-md border border-border bg-popover p-1 text-foreground shadow-md", className)}
        {...props}
      />
    </Menu.Portal>
  )
}

export function ContextMenuItem({ className, variant = "default", ...props }: ComponentProps<typeof Menu.Item> & { variant?: "default" | "destructive" }) {
  return (
    <Menu.Item
      data-slot="context-menu-item"
      data-variant={variant}
      className={cn("flex cursor-default select-none items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[variant=destructive]:text-destructive data-[variant=destructive]:focus:bg-destructive-surface [&_svg]:size-4 [&_svg]:shrink-0", className)}
      {...props}
    />
  )
}
