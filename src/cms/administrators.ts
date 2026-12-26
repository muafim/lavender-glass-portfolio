// Server-side account labels. Supabase authorization also requires the private UUID binding.
export const administrators = [
  { email: "nyambik132@gmail.com", name: "Muhammad Firdaus Mu'afi" },
  { email: "karinawys24@gmail.com", name: "Karina Wahyu Sri Utami" },
] as const;
export function administrator(email?: string) {
  return administrators.find((person) => person.email === email?.trim().toLowerCase());
}
