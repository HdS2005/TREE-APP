import { PostStats } from "@/components/shared";
import { useUserContext } from "@/context/AuthContext";
import { multiFormatDateString } from "@/lib/utils";
import { Doc } from "@/types";
import { Link } from "react-router-dom";

type PostCardProps = {
  post: Doc;
};

const PostCard = ({ post }: PostCardProps) => {
  const { user } = useUserContext();

  if (!post.creator) return null;

  return (
    <div className="post-card">
      <div className="flex-between">
        <div className="flex items-center gap-3">
          <Link to={`/profile/${post.creator.$id}`}>
            <img
              src={
                post.creator?.imageUrl ||
                "/assets/icons/profile-placeholder.svg"
              }
              alt="creator"
              className="w-12 lg:h-12 rounded-full"
            />
          </Link>

          <div className="flex flex-col">
            <p className="base-medium lg:body-bold text-black">
              {post.creator.name}
            </p>
            <div className="flex-center gap-2 text-gray-700">
              <p className="subtle-semibold lg:small-regular text-black">
                {multiFormatDateString(post.$createdAt)}
              </p>
              {post.location && (
                <>
                  •
                  <p className="subtle-semibold lg:small-regular text-black">
                    {post.location}
                  </p>
                </>
              )}
            </div>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              {post.lat != null && post.lng != null && (
                <a
                  href={`https://www.google.com/maps?q=${post.lat},${post.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  title="Approximate location (rounded to about 100 m)"
                  className="subtle-semibold bg-green-100 text-green-900 rounded-full px-2 py-0.5">
                  📍 GPS location
                </a>
              )}
              {post.xp > 0 && (
                <span className="subtle-semibold bg-yellow-100 text-yellow-900 rounded-full px-2 py-0.5">
                  🌳 +{post.xp} XP
                </span>
              )}
            </div>
          </div>
        </div>

        <Link
          to={`/update-post/${post.$id}`}
          className={`${user.id !== post.creator.$id && "hidden"}`}>
          <img
            src={"/assets/icons/edit.svg"}
            alt="edit"
            width={20}
            height={20}
          />
        </Link>
      </div>

      <Link to={`/posts/${post.$id}`}>
        <div className="small-medium lg:base-medium py-5">
          <p className="text-black">{post.caption}</p>
          <ul className="flex gap-1 mt-2">
            {post.tags.map((tag: string, index: string) => (
              <li key={`${tag}${index}`} className="text-gray-700 small-regular text-black">
                #{tag}
              </li>
            ))}
          </ul>
        </div>

        <img
          src={post.imageUrl || "/assets/images/TREE_SIGNUP.jpg"}
          alt="post image"
          className="post-card_img"
        />
      </Link>

      <PostStats post={post} userId={user.id} />
    </div>
  );
};

export default PostCard;
