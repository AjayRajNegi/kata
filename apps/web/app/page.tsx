import { redirect } from "next/navigation";

// The events list is the home page; it sends signed-out users to /login.
export default function Home() {
  redirect("/events");
}
