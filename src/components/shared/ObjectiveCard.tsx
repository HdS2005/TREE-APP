import { useNavigate } from "react-router-dom";
import { useGetCommunityStats } from "@/lib/react-query/queries";

// Community goals (what the community is aiming for). The progress numbers come from real posts.
const GOALS = { today: 10, month: 100, year: 1000 };

type BlockProps = { value: number; label: string; goal: number };

// Compact on phones: three blocks side by side, smaller text
const Block = ({ value, label, goal }: BlockProps) => (
  <div className="text-center min-w-0">
    <h3 className="text-xl sm:text-3xl font-bold text-green-900">{value.toLocaleString()}</h3>
    <p className="text-xs sm:text-base text-green-800 leading-tight">{label}</p>
    <div className="w-full bg-gray-100 rounded-full h-2 mt-2">
      <div className="bg-green-500 h-2 rounded-full" style={{ width: `${Math.min(100, (value / goal) * 100)}%` }} />
    </div>
    <p className="text-[11px] sm:text-sm text-gray-600 mt-1.5">Goal {goal.toLocaleString()}</p>
  </div>
);

const ObjectiveCard = () => {
  const navigate = useNavigate();
  const { data: stats } = useGetCommunityStats();

  return (
    <div className="bg-white p-3 sm:p-6 rounded-lg my-3 sm:my-6 w-full max-w-5xl shadow-lg border-2 border-primary">
      <div className="grid grid-cols-3 gap-2 sm:gap-6">
        <Block value={stats?.today ?? 0} label="Planted today" goal={GOALS.today} />
        <Block value={stats?.month ?? 0} label="This month" goal={GOALS.month} />
        <Block value={stats?.year ?? 0} label="This year" goal={GOALS.year} />
      </div>

      <div className="flex justify-center mt-3 sm:mt-6">
        <button
          className="bg-green-700 text-white text-sm sm:text-base py-2 px-4 rounded-full shadow-lg hover:bg-green-800 transition-colors"
          onClick={() => navigate("/create-post")}>
          Plant a tree
        </button>
      </div>
    </div>
  );
};

export default ObjectiveCard;
