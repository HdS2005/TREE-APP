import { useNavigate } from "react-router-dom";
import { useGetCommunityStats } from "@/lib/react-query/queries";

// Community goals (what the community is aiming for). The progress numbers come from real posts.
const GOALS = { today: 10, month: 100, year: 1000 };

type BlockProps = { value: number; label: string; goalLabel: string; goal: number };

const Block = ({ value, label, goalLabel, goal }: BlockProps) => (
  <div className="text-center">
    <h3 className="text-2xl md:text-3xl font-bold text-green-900">{value.toLocaleString()}</h3>
    <p className="text-green-800">{label}</p>
    <div className="w-full bg-gray-100 rounded-full h-2.5 mt-2">
      <div className="bg-green-500 h-2.5 rounded-full" style={{ width: `${Math.min(100, (value / goal) * 100)}%` }} />
    </div>
    <p className="text-sm text-gray-600 mt-2">
      {goalLabel} {goal.toLocaleString()}
    </p>
  </div>
);

const ObjectiveCard = () => {
  const navigate = useNavigate();
  const { data: stats } = useGetCommunityStats();

  return (
    <div className="bg-white p-4 md:p-6 rounded-lg my-4 md:my-6 w-full max-w-5xl shadow-lg border-2 border-primary">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
        <Block value={stats?.today ?? 0} label="Trees planted today" goalLabel="Today's goal" goal={GOALS.today} />
        <Block value={stats?.month ?? 0} label="Trees planted this month" goalLabel="This month's goal" goal={GOALS.month} />
        <Block value={stats?.year ?? 0} label="Trees planted this year" goalLabel="This year's goal" goal={GOALS.year} />
      </div>

      <div className="flex justify-center mt-4 md:mt-6">
        <button
          className="bg-green-700 text-white py-2 px-4 rounded-full shadow-lg hover:bg-green-800 transition-colors"
          onClick={() => navigate("/create-post")}>
          Plant trees
        </button>
      </div>
    </div>
  );
};

export default ObjectiveCard;
