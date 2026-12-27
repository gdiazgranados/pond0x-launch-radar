import type { Metadata } from "next"
import { StatisticsDashboard } from "./StatisticsDashboard"

export const metadata: Metadata = {
  title: "Ecosystem Statistics | Pond0x Launch Radar",
  description: "Score-neutral observational statistics on Pond0x portal activity, finalized SOL payments and observed mining transfers.",
}

export default function StatisticsPage() {
  return <StatisticsDashboard />
}
