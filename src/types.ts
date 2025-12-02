// Tipos para as respostas da API

export interface User {
  id: number;
  name: string;
  email: string;
  createdAt?: string;
}

export interface Music {
  id: number;
  name: string;
  artist: string;
  duration?: number;
  createdAt?: string;
}

export interface Playlist {
  id: number;
  name: string;
  userId?: number;
  isSystem?: boolean;
  createdAt?: string;
}

export interface ListUsersResponse {
  users?: User[];
  data?: User[];
  total?: number;
  page?: number;
  pageSize?: number;
}

export interface ListMusicsResponse {
  musics?: Music[];
  data?: Music[];
  total?: number;
  page?: number;
  pageSize?: number;
}

export interface ListPlaylistsResponse {
  playlists?: Playlist[];
  data?: Playlist[];
  total?: number;
  page?: number;
  pageSize?: number;
}
