import { Doc } from "@/types";
import { Link } from "react-router-dom";

type UserCardProps = {
  user: Doc & { postCount?: number; trees?: number; xp?: number; title?: string; level?: number };
  isFirst?: boolean;
  isSecond?: boolean;
  isThird?: boolean;
};

const UserCard = ({ user, isFirst = false, isSecond = false, isThird = false }: UserCardProps) => {
  const medal = isFirst ? "🥇" : isSecond ? "🥈" : isThird ? "🥉" : null;

  // Compact row on phones (avatar left, text right), stacked card from md up
  return (
    <Link
      to={`/profile/${user.$id}`}
      className="relative flex flex-row md:flex-col items-center gap-3 md:gap-0 p-3 md:p-4 bg-white rounded-lg shadow-md border-2 border-primary hover:shadow-lg transition-shadow duration-300">
      {medal && <div className="absolute top-1 left-1 md:top-2 md:left-2 text-xl md:text-3xl">{medal}</div>}

      <img
        src={user.imageUrl || "/assets/icons/profile-placeholder.svg"}
        alt="creator"
        className="rounded-full w-12 h-12 md:w-16 md:h-16 md:mb-3 shrink-0"
      />

      <div className="flex flex-col items-start md:items-center min-w-0">
        <p className="text-base font-medium text-gray-900 line-clamp-1">{user.name}</p>
        <p className="text-sm text-gray-600 line-clamp-1">@{user.username}</p>
        {user.xp !== undefined && (
          <>
            <p className="text-sm font-semibold text-green-800 md:mt-2">
              {user.xp} XP · Level {user.level} {user.title}
            </p>
            <p className="text-sm text-gray-500">
              🌳 {user.trees ?? 0} {user.trees === 1 ? "tree" : "trees"} · {user.postCount ?? 0} posts
            </p>
          </>
        )}
      </div>
    </Link>
  );
};

export default UserCard;
