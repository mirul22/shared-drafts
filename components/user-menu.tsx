"use client";

import { callApi, errorText } from "@/lib/client";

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
    } catch (e) {
      window.alert(errorText(e));
    }
  }

  return (
    <div className="user-menu">
      <span>{name}</span>
      <button className="quiet" onClick={switchUser}>Switch user</button>
    </div>
  );
}
