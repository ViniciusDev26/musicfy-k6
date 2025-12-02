// Tipos para SOAP

export interface UserSoapDto {
  Id: number;
  Name: string;
  BirthDate: string;
  Email: string;
  Age: number;
}

export interface MusicSoapDto {
  Id: number;
  Name: string;
  Artist: string;
  AudioUrl: string;
}

export interface PlaylistSoapDto {
  Id: number;
  Name: string;
  UserId?: number;
  IsSystemPlaylist: boolean;
  CreatedAt: string;
  OwnerName?: string;
}

export interface GetUsersRequest {
  Page?: number;
  PageSize?: number;
}

export interface GetUsersResponse {
  Users: UserSoapDto[];
  TotalCount: number;
  Page?: number;
  PageSize?: number;
  TotalPages?: number;
}

export interface GetMusicsRequest {
  PlaylistId?: number;
  Artist?: string;
  SearchTerm?: string;
  Page?: number;
  PageSize?: number;
}

export interface GetMusicsResponse {
  Musics: MusicSoapDto[];
  TotalCount: number;
  Page?: number;
  PageSize?: number;
  TotalPages?: number;
}

export interface GetPlaylistsRequest {
  UserId?: number;
  SystemOnly?: boolean;
  Page?: number;
  PageSize?: number;
}

export interface GetPlaylistsResponse {
  Playlists: PlaylistSoapDto[];
  TotalCount: number;
  Page?: number;
  PageSize?: number;
  TotalPages?: number;
}
