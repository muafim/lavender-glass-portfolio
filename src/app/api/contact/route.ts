import { handleContact, mailConfig } from "@/lib/mail";

export async function POST(request: Request) {
  return handleContact(request, mailConfig());
}
