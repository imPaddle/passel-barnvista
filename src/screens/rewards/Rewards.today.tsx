import { Award } from "lucide-react";
import { TodayCard } from "@/today/TodayUi";

/**
 * Rewards, Today (Chat J). The current application has nothing of the kind:
 * no points, no reward levels, and no screen where they could be set. The
 * Today side says so and shows nothing else.
 */
export const RewardsToday = () => (
  <div className="min-w-[900px]">
    <TodayCard title="Rewards" icon={<Award className="h-5 w-5" aria-hidden />}>
      <p className="text-sm" data-testid="today-rewards-none">
        There is no rewards screen in BarnVista today. Completing a training earns nothing that the application records.
      </p>
    </TodayCard>
  </div>
);
