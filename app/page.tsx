import { replayPatrol } from "@/lib/agent/patrol";
import Dashboard from "./Dashboard";
import { Suspense } from "react";

async function Report(){
  "use cache";
  const [stress, before] = await Promise.all([replayPatrol(), replayPatrol(true)]);
  return <Dashboard stress={stress} before={before}/>;
}
export default function Home(){
  return <Suspense fallback={<main className="wrap loading">Opening the recorded treasury…</main>}><Report/></Suspense>
}
