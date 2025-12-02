using Grpc.Core;
using Api.Grpc;

namespace MusicfyGrpcServer.Services;

public class MusicServiceImpl : MusicService.MusicServiceBase
{
    private static readonly Dictionary<int, MusicData> Musics = new();
    private static int _currentId = 1;

    static MusicServiceImpl()
    {
        // Initialize with sample data
        CreateSampleMusic("Bohemian Rhapsody", "Queen", "https://example.com/bohemian-rhapsody.mp3");
        CreateSampleMusic("Hotel California", "Eagles", "https://example.com/hotel-california.mp3");
        CreateSampleMusic("Stairway to Heaven", "Led Zeppelin", "https://example.com/stairway-to-heaven.mp3");
        CreateSampleMusic("Imagine", "John Lennon", "https://example.com/imagine.mp3");
        CreateSampleMusic("Smells Like Teen Spirit", "Nirvana", "https://example.com/smells-like-teen-spirit.mp3");
    }

    private static void CreateSampleMusic(string name, string artist, string audioUrl)
    {
        var music = new MusicData
        {
            Id = _currentId++,
            Name = name,
            Artist = artist,
            AudioUrl = audioUrl
        };
        Musics[music.Id] = music;
    }

    public override Task<GetMusicsResponse> GetMusics(GetMusicsRequest request, ServerCallContext context)
    {
        var filteredMusics = Musics.Values.AsEnumerable();

        // Filter by artist if provided
        if (request.HasArtist && !string.IsNullOrEmpty(request.Artist))
        {
            var artist = request.Artist.ToLower();
            filteredMusics = filteredMusics.Where(m => m.Artist.ToLower().Contains(artist));
        }

        // Filter by search term if provided
        if (request.HasSearchTerm && !string.IsNullOrEmpty(request.SearchTerm))
        {
            var searchTerm = request.SearchTerm.ToLower();
            filteredMusics = filteredMusics.Where(m =>
                m.Name.ToLower().Contains(searchTerm) ||
                m.Artist.ToLower().Contains(searchTerm));
        }

        var musicList = filteredMusics.ToList();
        var page = request.HasPage ? request.Page : 1;
        var pageSize = request.HasPageSize ? request.PageSize : 10;

        var totalCount = musicList.Count;
        var totalPages = (int)Math.Ceiling((double)totalCount / pageSize);

        var startIndex = (page - 1) * pageSize;
        var endIndex = Math.Min(startIndex + pageSize, totalCount);

        var response = new GetMusicsResponse
        {
            TotalCount = totalCount,
            Page = page,
            PageSize = pageSize,
            TotalPages = totalPages
        };

        if (startIndex < totalCount)
        {
            var pageMusics = musicList.Skip(startIndex).Take(pageSize);
            foreach (var music in pageMusics)
            {
                response.Musics.Add(BuildMusicResponse(music));
            }
        }

        return Task.FromResult(response);
    }

    public override Task<MusicResponse> CreateMusic(CreateMusicRequest request, ServerCallContext context)
    {
        var musicId = _currentId++;

        var music = new MusicData
        {
            Id = musicId,
            Name = request.Name,
            Artist = request.Artist,
            AudioUrl = request.AudioUrl
        };

        Musics[musicId] = music;

        return Task.FromResult(BuildMusicResponse(music));
    }

    private static MusicResponse BuildMusicResponse(MusicData music)
    {
        return new MusicResponse
        {
            Id = music.Id,
            Name = music.Name,
            Artist = music.Artist,
            AudioUrl = music.AudioUrl
        };
    }

    private class MusicData
    {
        public int Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Artist { get; set; } = string.Empty;
        public string AudioUrl { get; set; } = string.Empty;
    }
}
