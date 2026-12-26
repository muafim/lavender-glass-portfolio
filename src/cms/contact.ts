import { publicEmail } from "../content/contact-email";
import type { Store } from "./model";

// Normalize only the contact destination. Preserve visibility, draft text and publication state.
export function setPublicDestination(store: Store) {
  let changed = false;
  for (const entry of store.entries) {
    if (entry.kind !== "contact") continue;
    for (const value of [entry.work, entry.live]) {
      if (value && value.fields.email !== publicEmail) {
        value.fields.email = publicEmail;
        changed = true;
      }
    }
  }
  return changed;
}
