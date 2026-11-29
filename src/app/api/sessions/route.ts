import { json } from "@/lib/http";
import { allowCreate, createLab, view } from "@/lib/store";

export async function POST() {
  if (!allowCreate()) {
    return json({ error: "This process can open 30 benches a minute. Try again shortly." }, 429);
  }
  return json(view(createLab("hardened")), 201);
}
