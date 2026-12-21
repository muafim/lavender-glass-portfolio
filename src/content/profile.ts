import { profileSchema } from "./schema";
import { preview } from "./mode";

// Role label taken from the latest CV.
export const proposedHeadline = "Data Analyst & Reporting";
export const profile = profileSchema.parse({
  status: "published",
  name: "Karina Wahyu",
  role: proposedHeadline,
  bio: "Turning data into insight, and insight into impact.",
  // Both social platforms and URLs are explicitly linked on page 1.
  linkedin: "https://www.linkedin.com/in/karina-wahyu-sri-utami/",
  instagram: "https://www.instagram.com/karinavnl/",
  // Temporary public address. Keep the private CONTACT_TO setting in sync.
  email: "nyambik132@gmail.com",
  cv: null,
  github: null,
});
export const showProfile = profile.status === "published" || (preview && profile.status === "preview");
export const identity = showProfile ? {name: profile.name, role: profile.role} : {name:"Portfolio",role:""};
