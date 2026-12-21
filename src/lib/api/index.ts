import { INewPost, INewUser, IUpdatePost, IUpdateUser, Doc, DocList } from "@/types";

const API_URL: string =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ||
  "http://localhost:5000/api";

const TOKEN_KEY = "newtree_token";

export const getToken = () => localStorage.getItem(TOKEN_KEY);
const setToken = (token: string) => localStorage.setItem(TOKEN_KEY, token);
const clearToken = () => localStorage.removeItem(TOKEN_KEY);

class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T = any>(
  path: string,
  options: { method?: string; json?: unknown; form?: FormData } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let body: BodyInit | undefined;
  if (options.form) {
    body = options.form; // browser sets the multipart boundary itself
  } else if (options.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.json);
  }

  const res = await fetch(`${API_URL}${path}`, {
    method: options.method || "GET",
    headers,
    body,
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.message || "Request failed");
  return data as T;
}

// ============================================================
// AUTH
// ============================================================

// ============================== SIGN UP
export async function createUserAccount(user: INewUser) {
  try {
    return await request<Doc>("/auth/signup", { method: "POST", json: user });
  } catch (error) {
    console.log(error);
    throw error;
  }
}

// ============================== SIGN IN
export async function signInAccount(user: { email: string; password: string }) {
  try {
    const { token, user: me } = await request<{ token: string; user: Doc }>(
      "/auth/login",
      { method: "POST", json: user }
    );
    setToken(token);
    return me;
  } catch (error) {
    console.log(error);
    throw error;
  }
}

// ============================== GET USER
export async function getCurrentUser() {
  if (!getToken()) return null;
  try {
    return await request<Doc>("/auth/me");
  } catch (error) {
    console.log(error);
    // Expired / invalid token: drop it so the app sends the user to sign-in
    if (error instanceof ApiError && error.status === 401) clearToken();
    return null;
  }
}

// ============================== SIGN OUT
export async function signOutAccount() {
  clearToken();
  return { status: "Ok" };
}

// ============================================================
// POSTS
// ============================================================

function postForm(post: { caption: string; location?: string; tags?: string; file: File[]; lat?: number; lng?: number; accuracy?: number }) {
  const form = new FormData();
  if (post.lat !== undefined && post.lng !== undefined) {
    form.append("lat", String(post.lat));
    form.append("lng", String(post.lng));
    if (post.accuracy !== undefined) form.append("accuracy", String(post.accuracy));
  }
  form.append("caption", post.caption);
  form.append("location", post.location ?? "");
  form.append("tags", post.tags ?? "");
  if (post.file?.length) form.append("file", post.file[0]);
  return form;
}

// ============================== CREATE POST
export async function createPost(post: INewPost) {
  try {
    return await request<Doc>("/posts", { method: "POST", form: postForm(post) });
  } catch (error) {
    console.log(error);
  }
}

// ============================== GET POSTS
export async function searchPosts(searchTerm: string) {
  try {
    return await request<DocList>(`/posts/search?q=${encodeURIComponent(searchTerm)}`);
  } catch (error) {
    console.log(error);
  }
}

export async function getInfinitePosts({ pageParam }: { pageParam: string | number }) {
  try {
    const qs = pageParam ? `?cursor=${encodeURIComponent(String(pageParam))}` : "";
    return await request<DocList>(`/posts${qs}`);
  } catch (error) {
    console.log(error);
  }
}

// ============================== GET POST BY ID
export async function getPostById(postId?: string) {
  if (!postId) throw Error;
  try {
    return await request<Doc>(`/posts/${postId}`);
  } catch (error) {
    console.log(error);
  }
}

// ============================== UPDATE POST
export async function updatePost(post: IUpdatePost) {
  try {
    return await request<Doc>(`/posts/${post.postId}`, {
      method: "PUT",
      form: postForm(post),
    });
  } catch (error) {
    console.log(error);
  }
}

// ============================== DELETE POST
export async function deletePost(postId?: string, imageId?: string) {
  if (!postId || !imageId) return;
  try {
    return await request<{ status: string }>(`/posts/${postId}`, { method: "DELETE" });
  } catch (error) {
    console.log(error);
  }
}

// ============================== LIKE / UNLIKE POST
export async function likePost(postId: string, likesArray: string[]) {
  try {
    return await request<Doc>(`/posts/${postId}/likes`, {
      method: "PUT",
      json: { likesArray },
    });
  } catch (error) {
    console.log(error);
  }
}

// ============================== SAVE POST
export async function savePost(_userId: string, postId: string) {
  try {
    return await request<Doc>("/saves", { method: "POST", json: { postId } });
  } catch (error) {
    console.log(error);
  }
}

// ============================== DELETE SAVED POST
export async function deleteSavedPost(savedRecordId: string) {
  try {
    return await request<{ status: string }>(`/saves/${savedRecordId}`, { method: "DELETE" });
  } catch (error) {
    console.log(error);
  }
}

// ============================== GET USER'S POSTS
export async function getUserPosts(userId?: string) {
  if (!userId) return;
  try {
    const user = await request<Doc>(`/users/${userId}`);
    return { total: user.posts.length, documents: user.posts } as DocList;
  } catch (error) {
    console.log(error);
  }
}

// ============================== GET RECENT POSTS
export async function getRecentPosts() {
  try {
    return await request<DocList>("/posts/recent");
  } catch (error) {
    console.log(error);
  }
}

// ============================================================
// USER
// ============================================================

// ============================== GET USERS
export async function getUsers(limit?: number) {
  try {
    return await request<DocList>(`/users${limit ? `?limit=${limit}` : ""}`);
  } catch (error) {
    console.log(error);
  }
}

// ============================== GET USER BY ID
export async function getUserById(userId: string) {
  try {
    return await request<Doc>(`/users/${userId}`);
  } catch (error) {
    console.log(error);
  }
}

// ============================== UPDATE USER
export async function updateUser(user: IUpdateUser) {
  try {
    const form = new FormData();
    form.append("name", user.name);
    form.append("bio", user.bio ?? "");
    if (user.file?.length) form.append("file", user.file[0]);
    return await request<Doc>(`/users/${user.userId}`, { method: "PATCH", form });
  } catch (error) {
    console.log(error);
  }
}

// ============================================================
// COMMUNITY STATS
// ============================================================
export async function getCommunityStats() {
  try {
    // tz = the visitor's timezone offset so "today" means their own day
    return await request<{ today: number; month: number; year: number; total: number }>(
      `/stats/community?tz=${new Date().getTimezoneOffset()}`
    );
  } catch (error) {
    console.log(error);
  }
}
