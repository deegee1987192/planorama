import { WorkoutScreen } from "@/components/exercise/WorkoutScreen";

export default function WorkoutPage({ params }: { params: { no: string } }) {
  return <WorkoutScreen key={params.no} no={Number(params.no)} />;
}
