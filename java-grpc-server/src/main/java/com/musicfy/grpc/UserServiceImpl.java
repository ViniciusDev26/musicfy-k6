package com.musicfy.grpc;

import com.google.protobuf.Timestamp;
import io.grpc.stub.StreamObserver;
import users.Users.*;
import users.UserServiceGrpc;

import java.time.Instant;
import java.time.LocalDate;
import java.time.Period;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

public class UserServiceImpl extends UserServiceGrpc.UserServiceImplBase {

    private final ConcurrentHashMap<Integer, User> users = new ConcurrentHashMap<>();
    private final AtomicInteger currentId = new AtomicInteger(1);

    public UserServiceImpl() {
        // Initialize with some sample data
        createSampleUser("João Silva", "1990-01-15", "joao@example.com");
        createSampleUser("Maria Santos", "1985-05-20", "maria@example.com");
        createSampleUser("Pedro Costa", "1995-08-10", "pedro@example.com");
    }

    private void createSampleUser(String name, String birthDate, String email) {
        LocalDate date = LocalDate.parse(birthDate);
        Instant instant = date.atStartOfDay().toInstant(ZoneOffset.UTC);

        User user = new User(
            currentId.getAndIncrement(),
            name,
            instant,
            email
        );
        users.put(user.id, user);
    }

    @Override
    public void getUsers(GetUsersRequest request, StreamObserver<GetUsersResponse> responseObserver) {
        int page = request.hasPage() ? request.getPage() : 1;
        int pageSize = request.hasPageSize() ? request.getPageSize() : 10;

        List<User> allUsers = new ArrayList<>(users.values());
        int totalCount = allUsers.size();
        int totalPages = (int) Math.ceil((double) totalCount / pageSize);

        int startIndex = (page - 1) * pageSize;
        int endIndex = Math.min(startIndex + pageSize, totalCount);

        GetUsersResponse.Builder responseBuilder = GetUsersResponse.newBuilder()
            .setTotalCount(totalCount)
            .setPage(page)
            .setPageSize(pageSize)
            .setTotalPages(totalPages);

        if (startIndex < totalCount) {
            List<User> pageUsers = allUsers.subList(startIndex, endIndex);
            for (User user : pageUsers) {
                responseBuilder.addUsers(buildUserResponse(user));
            }
        }

        responseObserver.onNext(responseBuilder.build());
        responseObserver.onCompleted();
    }

    @Override
    public void createUser(CreateUserRequest request, StreamObserver<UserResponse> responseObserver) {
        int userId = currentId.getAndIncrement();

        Instant birthDate = Instant.ofEpochSecond(
            request.getBirthDate().getSeconds(),
            request.getBirthDate().getNanos()
        );

        User user = new User(
            userId,
            request.getName(),
            birthDate,
            request.getEmail()
        );

        users.put(userId, user);

        responseObserver.onNext(buildUserResponse(user));
        responseObserver.onCompleted();
    }

    private UserResponse buildUserResponse(User user) {
        Timestamp timestamp = Timestamp.newBuilder()
            .setSeconds(user.birthDate.getEpochSecond())
            .setNanos(user.birthDate.getNano())
            .build();

        LocalDate birthDate = LocalDate.ofInstant(user.birthDate, ZoneOffset.UTC);
        LocalDate now = LocalDate.now();
        int age = Period.between(birthDate, now).getYears();

        return UserResponse.newBuilder()
            .setId(user.id)
            .setName(user.name)
            .setBirthDate(timestamp)
            .setEmail(user.email)
            .setAge(age)
            .build();
    }

    private static class User {
        int id;
        String name;
        Instant birthDate;
        String email;

        User(int id, String name, Instant birthDate, String email) {
            this.id = id;
            this.name = name;
            this.birthDate = birthDate;
            this.email = email;
        }
    }
}
