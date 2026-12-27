"use client";

import { ArrowLeftRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { callApi, errorText } from "@/lib/client";
import { PersonAvatar } from "./person-avatar";

type Props = {
  name: string;
  /** Saves open work first. Switching stops if it returns false. */
  beforeSwitch?: () => Promise<boolean>;
};

export function UserMenu({ name, beforeSwitch }: Props) {
  async function switchUser() {
    if (beforeSwitch && !(await beforeSwitch())) return;
    try {
      await callApi("DELETE", "/api/session");
      window.location.assign("/");
    } catch (error) {
      toast.error(errorText(error));
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full" aria-label={`Account: ${name}`}>
          <PersonAvatar name={name} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>{name}</DropdownMenuLabel>
        <DropdownMenuItem onSelect={switchUser}>
          <ArrowLeftRight aria-hidden /> Switch user
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
