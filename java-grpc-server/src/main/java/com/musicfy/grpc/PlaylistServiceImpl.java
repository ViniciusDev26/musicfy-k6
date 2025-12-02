package com.musicfy.grpc;

import com.google.protobuf.Timestamp;
import io.grpc.stub.StreamObserver;
import playlists.Playlists.*;
import playlists.PlaylistServiceGrpc;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Collectors;

public class PlaylistServiceImpl extends PlaylistServiceGrpc.PlaylistServiceImplBase {

    private final ConcurrentHashMap<Integer, Playlist> playlists = new ConcurrentHashMap<>();
    private final AtomicInteger currentId = new AtomicInteger(1);

    public PlaylistServiceImpl() {
        // Initialize with some sample data
        createSamplePlaylist("Rock Classics", null, true, new int[]{1, 2, 3});
        createSamplePlaylist("80s Hits", null, true, new int[]{4, 5});
        createSamplePlaylist("My Favorites", 1, false, new int[]{1, 4});
    }

    private void createSamplePlaylist(String name, Integer userId, boolean isSystem, int[] musicIds) {
        Set<Integer> musicSet = new HashSet<>();
        for (int musicId : musicIds) {
            musicSet.add(musicId);
        }

        Playlist playlist = new Playlist(
            currentId.getAndIncrement(),
            name,
            userId,
            isSystem,
            Instant.now(),
            musicSet
        );
        playlists.put(playlist.id, playlist);
    }

    @Override
    public void getPlaylists(GetPlaylistsRequest request, StreamObserver<GetPlaylistsResponse> responseObserver) {
        List<Playlist> filteredPlaylists = new ArrayList<>(playlists.values());

        // Filter by user ID if provided
        if (request.hasUserId()) {
            int userId = request.getUserId();
            filteredPlaylists = filteredPlaylists.stream()
                .filter(p -> p.userId != null && p.userId == userId)
                .collect(Collectors.toList());
        }

        // Filter by system playlists if requested
        if (request.hasSystemOnly() && request.getSystemOnly()) {
            filteredPlaylists = filteredPlaylists.stream()
                .filter(p -> p.isSystemPlaylist)
                .collect(Collectors.toList());
        }

        int page = request.hasPage() ? request.getPage() : 1;
        int pageSize = request.hasPageSize() ? request.getPageSize() : 10;

        int totalCount = filteredPlaylists.size();
        int totalPages = (int) Math.ceil((double) totalCount / pageSize);

        int startIndex = (page - 1) * pageSize;
        int endIndex = Math.min(startIndex + pageSize, totalCount);

        GetPlaylistsResponse.Builder responseBuilder = GetPlaylistsResponse.newBuilder()
            .setTotalCount(totalCount)
            .setPage(page)
            .setPageSize(pageSize)
            .setTotalPages(totalPages);

        if (startIndex < totalCount) {
            List<Playlist> pagePlaylists = filteredPlaylists.subList(startIndex, endIndex);
            for (Playlist playlist : pagePlaylists) {
                responseBuilder.addPlaylists(buildPlaylistResponse(playlist));
            }
        }

        responseObserver.onNext(responseBuilder.build());
        responseObserver.onCompleted();
    }

    @Override
    public void createPlaylist(CreatePlaylistRequest request, StreamObserver<PlaylistResponse> responseObserver) {
        int playlistId = currentId.getAndIncrement();

        Integer userId = request.hasUserId() ? request.getUserId() : null;
        Set<Integer> musicIds = new HashSet<>(request.getMusicIdsList());

        Playlist playlist = new Playlist(
            playlistId,
            request.getName(),
            userId,
            false, // User-created playlists are not system playlists
            Instant.now(),
            musicIds
        );

        playlists.put(playlistId, playlist);

        responseObserver.onNext(buildPlaylistResponse(playlist));
        responseObserver.onCompleted();
    }

    private PlaylistResponse buildPlaylistResponse(Playlist playlist) {
        Timestamp timestamp = Timestamp.newBuilder()
            .setSeconds(playlist.createdAt.getEpochSecond())
            .setNanos(playlist.createdAt.getNano())
            .build();

        PlaylistResponse.Builder builder = PlaylistResponse.newBuilder()
            .setId(playlist.id)
            .setName(playlist.name)
            .setIsSystemPlaylist(playlist.isSystemPlaylist)
            .setCreatedAt(timestamp);

        if (playlist.userId != null) {
            builder.setUserId(playlist.userId);
            // In a real app, you would fetch the user name from UserService
            builder.setOwnerName("User " + playlist.userId);
        }

        return builder.build();
    }

    static class Playlist {
        int id;
        String name;
        Integer userId;
        boolean isSystemPlaylist;
        Instant createdAt;
        Set<Integer> musicIds;

        Playlist(int id, String name, Integer userId, boolean isSystemPlaylist, Instant createdAt, Set<Integer> musicIds) {
            this.id = id;
            this.name = name;
            this.userId = userId;
            this.isSystemPlaylist = isSystemPlaylist;
            this.createdAt = createdAt;
            this.musicIds = musicIds;
        }
    }
}
