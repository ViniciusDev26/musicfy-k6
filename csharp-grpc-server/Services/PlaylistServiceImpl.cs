using Grpc.Core;
using Api.Grpc;
using Google.Protobuf.WellKnownTypes;

namespace MusicfyGrpcServer.Services;

public class PlaylistServiceImpl : PlaylistService.PlaylistServiceBase
{
    private static readonly Dictionary<int, PlaylistData> Playlists = new();
    private static int _currentId = 1;

    static PlaylistServiceImpl()
    {
        // Initialize with sample data
        CreateSamplePlaylist("Rock Classics", null, true, new[] { 1, 2, 3 });
        CreateSamplePlaylist("80s Hits", null, true, new[] { 4, 5 });
        CreateSamplePlaylist("My Favorites", 1, false, new[] { 1, 4 });
    }

    private static void CreateSamplePlaylist(string name, int? userId, bool isSystem, int[] musicIds)
    {
        var playlist = new PlaylistData
        {
            Id = _currentId++,
            Name = name,
            UserId = userId,
            IsSystemPlaylist = isSystem,
            CreatedAt = DateTime.UtcNow,
            MusicIds = new HashSet<int>(musicIds)
        };
        Playlists[playlist.Id] = playlist;
    }

    public override Task<GetPlaylistsResponse> GetPlaylists(GetPlaylistsRequest request, ServerCallContext context)
    {
        var filteredPlaylists = Playlists.Values.AsEnumerable();

        // Filter by user ID if provided
        if (request.HasUserId)
        {
            var userId = request.UserId;
            filteredPlaylists = filteredPlaylists.Where(p => p.UserId == userId);
        }

        // Filter by system playlists if requested
        if (request.HasSystemOnly && request.SystemOnly)
        {
            filteredPlaylists = filteredPlaylists.Where(p => p.IsSystemPlaylist);
        }

        var playlistList = filteredPlaylists.ToList();
        var page = request.HasPage ? request.Page : 1;
        var pageSize = request.HasPageSize ? request.PageSize : 10;

        var totalCount = playlistList.Count;
        var totalPages = (int)Math.Ceiling((double)totalCount / pageSize);

        var startIndex = (page - 1) * pageSize;
        var endIndex = Math.Min(startIndex + pageSize, totalCount);

        var response = new GetPlaylistsResponse
        {
            TotalCount = totalCount,
            Page = page,
            PageSize = pageSize,
            TotalPages = totalPages
        };

        if (startIndex < totalCount)
        {
            var pagePlaylists = playlistList.Skip(startIndex).Take(pageSize);
            foreach (var playlist in pagePlaylists)
            {
                response.Playlists.Add(BuildPlaylistResponse(playlist));
            }
        }

        return Task.FromResult(response);
    }

    public override Task<PlaylistResponse> CreatePlaylist(CreatePlaylistRequest request, ServerCallContext context)
    {
        var playlistId = _currentId++;

        var playlist = new PlaylistData
        {
            Id = playlistId,
            Name = request.Name,
            UserId = request.HasUserId ? request.UserId : null,
            IsSystemPlaylist = false, // User-created playlists are not system playlists
            CreatedAt = DateTime.UtcNow,
            MusicIds = new HashSet<int>(request.MusicIds)
        };

        Playlists[playlistId] = playlist;

        return Task.FromResult(BuildPlaylistResponse(playlist));
    }

    private static PlaylistResponse BuildPlaylistResponse(PlaylistData playlist)
    {
        var response = new PlaylistResponse
        {
            Id = playlist.Id,
            Name = playlist.Name,
            IsSystemPlaylist = playlist.IsSystemPlaylist,
            CreatedAt = Timestamp.FromDateTime(DateTime.SpecifyKind(playlist.CreatedAt, DateTimeKind.Utc))
        };

        if (playlist.UserId.HasValue)
        {
            response.UserId = playlist.UserId.Value;
            // In a real app, you would fetch the user name from UserService
            response.OwnerName = $"User {playlist.UserId}";
        }

        return response;
    }

    private class PlaylistData
    {
        public int Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public int? UserId { get; set; }
        public bool IsSystemPlaylist { get; set; }
        public DateTime CreatedAt { get; set; }
        public HashSet<int> MusicIds { get; set; } = new();
    }
}
