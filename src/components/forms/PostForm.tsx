import { zodResolver } from "@hookform/resolvers/zod";
import { Doc } from "@/types";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import * as z from "zod";

import { FileUploader, Loader } from "@/components/shared";
import {
  Button,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  Textarea,
} from "@/components/ui";
import { useToast } from "@/components/ui/use-toast";
import { useUserContext } from "@/context/AuthContext";
import { useCreatePost, useUpdatePost } from "@/lib/react-query/queries";
import { useGeolocation } from "@/lib/useGeolocation";
import { PostValidation } from "@/lib/validation";
import { xpReasonText } from "@/lib/xp";

type PostFormProps = {
  post?: Doc;
  action: "Create" | "Update";
};

const PostForm = ({ post, action }: PostFormProps) => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useUserContext();
  const form = useForm<z.infer<typeof PostValidation>>({
    resolver: zodResolver(PostValidation),
    defaultValues: {
      caption: post ? post?.caption : "",
      file: [],
      location: post ? post.location : "",
      tags: post ? post.tags.join(",") : "",
    },
  });

  // Queries
  const { mutateAsync: createPost, isLoading: isLoadingCreate } = useCreatePost();
  const { mutateAsync: updatePost, isLoading: isLoadingUpdate } = useUpdatePost();

  // GPS: asked once when the "Create" form opens. Posting never depends on it.
  const { state: geo, request: requestLocation } = useGeolocation();
  useEffect(() => {
    if (action === "Create") requestLocation();
  }, [action, requestLocation]);

  const handleSubmit = async (value: z.infer<typeof PostValidation>) => {
    // ACTION = UPDATE (coordinates are locked once a tree is posted)
    if (post && action === "Update") {
      const updatedPost = await updatePost({
        ...value,
        postId: post.$id,
        imageId: post.imageId,
        imageUrl: post.imageUrl,
      });
      if (!updatedPost) {
        return toast({ title: "Update post failed. Please try again." });
      }
      return navigate(`/posts/${post.$id}`);
    }

    // ACTION = CREATE
    if (!value.file || value.file.length === 0) {
      return toast({ title: "Add a photo of your tree first." });
    }

    const newPost = await createPost({
      ...value,
      userId: user.id,
      ...(geo.status === "ready" && { lat: geo.lat, lng: geo.lng, accuracy: geo.accuracy }),
    });

    if (!newPost) {
      return toast({ title: "Create post failed. Please try again." });
    }

    toast(
      newPost.xp > 0
        ? { title: `🌳 +${newPost.xp} XP`, description: xpReasonText(newPost.xpReason) }
        : { title: "Posted, no XP this time", description: xpReasonText(newPost.xpReason) }
    );
    navigate("/");
  };

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(handleSubmit)}
        className="flex flex-col gap-9 w-full max-w-5xl">
        <FormField
          control={form.control}
          name="caption"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="shad-form_label">Caption</FormLabel>
              <FormControl>
                <Textarea className="shad-textarea custom-scrollbar" {...field} />
              </FormControl>
              <FormMessage className="shad-form_message" />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="file"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="shad-form_label">Add Photos</FormLabel>
              <FormControl>
                <FileUploader fieldChange={field.onChange} mediaUrl={post?.imageUrl} />
              </FormControl>
              <FormMessage className="shad-form_message" />
            </FormItem>
          )}
        />

        {/* GPS: this is what makes a post count as a tree */}
        {action === "Create" ? (
          <div className="rounded-lg border-2 border-primary bg-white p-4 text-black" aria-live="polite">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <p className="font-semibold">📍 Tree location (GPS)</p>
              <Button
                type="button"
                className="shad-button_dark_4"
                onClick={requestLocation}
                disabled={geo.status === "locating"}>
                {geo.status === "locating" ? "Locating…" : geo.status === "ready" ? "Refresh" : "Get my location"}
              </Button>
            </div>

            {geo.status === "idle" && <p className="small-regular mt-2">Tap the button to capture where you planted the tree.</p>}
            {geo.status === "locating" && <p className="small-regular mt-2">Finding your position…</p>}
            {geo.status === "ready" && (
              <p className="small-regular mt-2">
                ✅ Captured ({geo.lat.toFixed(4)}, {geo.lng.toFixed(4)}), accurate to about {Math.round(geo.accuracy)} m.
                {geo.accuracy > 100 && (
                  <span className="block text-red-600">
                    That is too imprecise to earn XP (it must be within 100 m). Move outside and tap Refresh.
                  </span>
                )}
              </p>
            )}
            {geo.status === "error" && <p className="small-regular mt-2 text-red-600">{geo.message}</p>}

            <p className="subtle-semibold mt-2 text-gray-700">
              Without GPS you can still post, but it won't earn XP. Each spot counts once per 30 days.
            </p>
          </div>
        ) : (
          <p className="small-regular text-gray-700">📍 The GPS location of a posted tree can't be changed.</p>
        )}

        <FormField
          control={form.control}
          name="location"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="shad-form_label">Place name (optional)</FormLabel>
              <FormControl>
                <Input type="text" placeholder="Lodhi Garden, Delhi" className="shad-input" {...field} />
              </FormControl>
              <FormMessage className="shad-form_message" />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="tags"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="shad-form_label">Add Tags (separated by comma " , ")</FormLabel>
              <FormControl>
                <Input placeholder="Neem, Park, Monsoon" type="text" className="shad-input" {...field} />
              </FormControl>
              <FormMessage className="shad-form_message" />
            </FormItem>
          )}
        />

        <div className="flex gap-4 items-center justify-end">
          <Button type="button" className="shad-button_dark_4" onClick={() => navigate(-1)}>
            Cancel
          </Button>
          <Button
            type="submit"
            className="shad-button_primary whitespace-nowrap"
            disabled={isLoadingCreate || isLoadingUpdate}>
            {(isLoadingCreate || isLoadingUpdate) && <Loader />}
            {action} Post
          </Button>
        </div>
      </form>
    </Form>
  );
};

export default PostForm;
