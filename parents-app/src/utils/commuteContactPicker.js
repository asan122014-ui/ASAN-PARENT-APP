import { Capacitor, registerPlugin } from "@capacitor/core";
const riderContacts = registerPlugin("RiderContacts");

export function supportsCommuteContactPicker(options = {}) {
  const platform = options.platform ?? Capacitor.getPlatform();
  const webContacts = options.webContacts ?? globalThis.navigator?.contacts;
  return platform === "android" || typeof webContacts?.select === "function";
}

export async function pickCommuteContact(options = {}) {
  const platform = options.platform ?? Capacitor.getPlatform();
  if (platform === "android") {
    const available = options.available ?? Capacitor.isPluginAvailable("RiderContacts");
    if (!available) throw new Error("Update the Parent app to choose contacts, or enter the rider details manually.");
    const pick = options.nativePick ?? (() => riderContacts.pick());
    const result = await pick();
    if (!result || result.cancelled) return null;
    return {name: typeof result.name === "string" ? [result.name] : [], tel: typeof result.tel === "string" ? [result.tel] : []};
  }
  const webContacts = options.webContacts ?? globalThis.navigator?.contacts;
  if (typeof webContacts?.select !== "function") return null;
  const [contact] = await webContacts.select(["name", "tel"], { multiple:false });
  return contact || null;
}
