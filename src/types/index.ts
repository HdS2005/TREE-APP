// src/types/index.ts

export type INavLink = {
  imgURL: string;
  route: string;
  label: string;
};

export type IUpdateUser = {
  userId: string;
  name: string;
  bio: string;
  imageId: string;
  imageUrl: URL | string;
  file: File[];
  username?: string;
};

export type INewPost = {
  userId: string;
  caption: string;
  file: File[];
  location?: string;
  tags?: string;
  // GPS captured on the device (optional: no GPS = no XP)
  lat?: number;
  lng?: number;
  accuracy?: number;
};

export type IUpdatePost = {
  postId: string;
  caption: string;
  imageId: string;
  imageUrl: URL | string;
  file: File[];
  location?: string;
  tags?: string;
};

export type IUser = {
  id: string;
  name: string;
  username: string;
  email: string;
  imageUrl: string;
  bio: string;
};

export type INewUser = {
  name: string;
  email: string;
  username: string;
  password: string;
  
};

// Shape of documents returned by the NewTree API (mirrors the old Appwrite shape)
export type Doc = {
  $id: string;
  $createdAt: string;
  $updatedAt: string;
  [key: string]: any;
};

export type DocList = {
  total: number;
  documents: Doc[];
};
