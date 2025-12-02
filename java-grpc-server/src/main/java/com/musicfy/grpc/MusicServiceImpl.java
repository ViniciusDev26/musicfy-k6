package com.musicfy.grpc;

import io.grpc.stub.StreamObserver;
import musics.Musics.*;
import musics.MusicServiceGrpc;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Collectors;

public class MusicServiceImpl extends MusicServiceGrpc.MusicServiceImplBase {

    private final ConcurrentHashMap<Integer, Music> musics = new ConcurrentHashMap<>();
    private final AtomicInteger currentId = new AtomicInteger(1);

    public MusicServiceImpl() {
        // Initialize with some sample data
        createSampleMusic("Bohemian Rhapsody", "Queen", "https://example.com/bohemian-rhapsody.mp3");
        createSampleMusic("Hotel California", "Eagles", "https://example.com/hotel-california.mp3");
        createSampleMusic("Stairway to Heaven", "Led Zeppelin", "https://example.com/stairway-to-heaven.mp3");
        createSampleMusic("Imagine", "John Lennon", "https://example.com/imagine.mp3");
        createSampleMusic("Smells Like Teen Spirit", "Nirvana", "https://example.com/smells-like-teen-spirit.mp3");
    }

    private void createSampleMusic(String name, String artist, String audioUrl) {
        Music music = new Music(
            currentId.getAndIncrement(),
            name,
            artist,
            audioUrl
        );
        musics.put(music.id, music);
    }

    @Override
    public void getMusics(GetMusicsRequest request, StreamObserver<GetMusicsResponse> responseObserver) {
        List<Music> filteredMusics = new ArrayList<>(musics.values());

        // Filter by artist if provided
        if (request.hasArtist() && !request.getArtist().isEmpty()) {
            String artist = request.getArtist().toLowerCase();
            filteredMusics = filteredMusics.stream()
                .filter(m -> m.artist.toLowerCase().contains(artist))
                .collect(Collectors.toList());
        }

        // Filter by search term if provided
        if (request.hasSearchTerm() && !request.getSearchTerm().isEmpty()) {
            String searchTerm = request.getSearchTerm().toLowerCase();
            filteredMusics = filteredMusics.stream()
                .filter(m -> m.name.toLowerCase().contains(searchTerm) ||
                            m.artist.toLowerCase().contains(searchTerm))
                .collect(Collectors.toList());
        }

        int page = request.hasPage() ? request.getPage() : 1;
        int pageSize = request.hasPageSize() ? request.getPageSize() : 10;

        int totalCount = filteredMusics.size();
        int totalPages = (int) Math.ceil((double) totalCount / pageSize);

        int startIndex = (page - 1) * pageSize;
        int endIndex = Math.min(startIndex + pageSize, totalCount);

        GetMusicsResponse.Builder responseBuilder = GetMusicsResponse.newBuilder()
            .setTotalCount(totalCount)
            .setPage(page)
            .setPageSize(pageSize)
            .setTotalPages(totalPages);

        if (startIndex < totalCount) {
            List<Music> pageMusics = filteredMusics.subList(startIndex, endIndex);
            for (Music music : pageMusics) {
                responseBuilder.addMusics(buildMusicResponse(music));
            }
        }

        responseObserver.onNext(responseBuilder.build());
        responseObserver.onCompleted();
    }

    @Override
    public void createMusic(CreateMusicRequest request, StreamObserver<MusicResponse> responseObserver) {
        int musicId = currentId.getAndIncrement();

        Music music = new Music(
            musicId,
            request.getName(),
            request.getArtist(),
            request.getAudioUrl()
        );

        musics.put(musicId, music);

        responseObserver.onNext(buildMusicResponse(music));
        responseObserver.onCompleted();
    }

    private MusicResponse buildMusicResponse(Music music) {
        return MusicResponse.newBuilder()
            .setId(music.id)
            .setName(music.name)
            .setArtist(music.artist)
            .setAudioUrl(music.audioUrl)
            .build();
    }

    public ConcurrentHashMap<Integer, Music> getMusics() {
        return musics;
    }

    static class Music {
        int id;
        String name;
        String artist;
        String audioUrl;

        Music(int id, String name, String artist, String audioUrl) {
            this.id = id;
            this.name = name;
            this.artist = artist;
            this.audioUrl = audioUrl;
        }
    }
}
