import { ClosingSection } from "@/features/home/components/closing-section";
import { HeroSection } from "@/features/home/components/hero-section";
import { ModularOverviewSection } from "@/features/home/components/modular-overview-section";
import { ReviewsSection } from "@/features/home/components/reviews-section";
import { WorkflowSection } from "@/features/home/components/workflow-section";

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col">
      <HeroSection />
      <ModularOverviewSection />
      <WorkflowSection />
      <ReviewsSection />
      <ClosingSection />
    </main>
  );
}
