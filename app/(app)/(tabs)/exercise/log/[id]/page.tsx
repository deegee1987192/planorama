import { WorkoutScreen } from "@/components/exercise/WorkoutScreen";

export default function WorkoutLogPage({ params }: { params: { id: string } }) {
  return <WorkoutScreen key={params.id} logId={params.id} />;
}
